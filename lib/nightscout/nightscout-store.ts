/*
 * Built by: Ace (Claude Opus 5.5)
 * Date: 2026-12-23
 *
 * Co-invented by Ren (vision) and Ace (implementation)
 * This wasn't built with compliance. It was built with defiance.
 */

/**
 * 📡💾 NIGHTSCOUT IMPORT: where things are saved, and the one network call.
 *
 * The rules (parsing, units, duplicates, paging) live in lib/services/nightscout.ts
 * and are tested there. This file is the plumbing around them.
 *
 * 🔐 SETTINGS (the switch, the site, the token) live in the profile's ENCRYPTED
 *    database, the same way the emergency numbers do (lib/emergency/emergency-info.ts):
 *    one daily_data row: date 2000-01-01 · category 'user' · subcategory 'nightscout-settings'.
 *    Not plain localStorage, because the token is a key to someone's glucose.
 *
 * 🩸 READINGS live one row per day: date YYYY-MM-DD · category 'health' ·
 *    subcategory 'nightscout-cgm', content = that day's readings (oldest → newest).
 *    A separate row from the hand-logged diabetes entries on purpose: a CGM sends
 *    ~288 readings a day, which would bury the entries a person typed in themselves.
 *    Every reading carries source: 'nightscout', so every screen can say where it came from.
 *
 * 📴 OFFLINE IS NORMAL. If the site can't be reached, the import says so calmly and
 *    nothing already saved changes.
 *
 * 🔑 The token is never printed: any URL that might reach a log goes through redactUrl().
 */

import { db, CATEGORIES, getCurrentTimestamp, formatDateForStorage } from '@/lib/database/dexie-db'
import { isDemoSandbox } from '@/lib/pwa-mode'
import {
  resolveNightscoutSettings, fetchRange, groupByDay, mergeReadings, redactUrl,
  type NightscoutSettings, type NightscoutReading, type FetchPage, type ImportOutcome,
} from '@/lib/services/nightscout'

const SETTINGS_ROW = { date: '2000-01-01', category: 'user', subcategory: 'nightscout-settings' } as const
export const READINGS_SUBCATEGORY = 'nightscout-cgm'
/** fired on window when settings or readings change, so open screens refresh */
export const NIGHTSCOUT_CHANGED = 'chaos-nightscout-changed'

function announce() {
  try { window.dispatchEvent(new Event(NIGHTSCOUT_CHANGED)) } catch { /* SSR */ }
}

// ─────────────────────────────────────────────────────────────────────────────
// ⚙️ Settings
// ─────────────────────────────────────────────────────────────────────────────

async function readSettingsRow() {
  return db.daily_data
    .where(['date', 'category', 'subcategory'])
    .equals([SETTINGS_ROW.date, SETTINGS_ROW.category, SETTINGS_ROW.subcategory])
    .first()
}

/** This profile's Nightscout settings. Nothing saved (or unreadable) → the default: OFF. */
export async function loadNightscoutSettings(): Promise<NightscoutSettings> {
  try {
    const row = await readSettingsRow()
    if (row && !row.metadata?.deleted_at) return resolveNightscoutSettings(row.content)
  } catch (e) {
    // deliberately no details: the row holds the token
    console.error('Nightscout: could not read saved settings; treating the import as off.')
  }
  return resolveNightscoutSettings(undefined)
}

export async function saveNightscoutSettings(s: NightscoutSettings): Promise<void> {
  if (isDemoSandbox()) return // the public demo never persists visitor writes
  const clean = resolveNightscoutSettings(s)
  const now = getCurrentTimestamp()
  const existing = await readSettingsRow()
  if (existing?.id != null) {
    await db.daily_data.update(existing.id, {
      content: clean,
      metadata: { ...(existing.metadata ?? {}), created_at: existing.metadata?.created_at ?? now, updated_at: now, deleted_at: undefined } as any,
    })
  } else {
    await db.daily_data.add({
      date: SETTINGS_ROW.date, category: SETTINGS_ROW.category, subcategory: SETTINGS_ROW.subcategory,
      content: clean, tags: ['nightscout-settings'],
      metadata: { created_at: now, updated_at: now, user_id: 'default-user', version: 1 },
    } as any)
  }
  announce()
}

// ─────────────────────────────────────────────────────────────────────────────
// 🩸 Readings
// ─────────────────────────────────────────────────────────────────────────────

/** The Nightscout readings saved for one day (YYYY-MM-DD), oldest → newest. */
export async function loadNightscoutDay(dateKey: string): Promise<NightscoutReading[]> {
  try {
    const row = await db.daily_data
      .where('[date+category+subcategory]')
      .equals([dateKey, CATEGORIES.HEALTH, READINGS_SUBCATEGORY])
      .first()
    if (!row || row.metadata?.deleted_at) return []
    return Array.isArray(row.content) ? row.content as NightscoutReading[] : []
  } catch (e) {
    console.error('Nightscout: could not read saved readings for', dateKey, e)
    return []
  }
}

/** Save readings into their days, merging with what's already there (no duplicates).
 *  Returns how many were new. */
export async function saveNightscoutReadings(readings: NightscoutReading[]): Promise<number> {
  if (isDemoSandbox()) return 0
  const byDay = groupByDay(readings, ms => formatDateForStorage(new Date(ms)))
  let added = 0
  for (const [dateKey, dayReadings] of byDay) {
    const existingRow = await db.daily_data
      .where('[date+category+subcategory]')
      .equals([dateKey, CATEGORIES.HEALTH, READINGS_SUBCATEGORY])
      .first()
    const existing = existingRow && Array.isArray(existingRow.content) && !existingRow.metadata?.deleted_at
      ? existingRow.content as NightscoutReading[] : []
    const { merged, added: n } = mergeReadings(existing, dayReadings)
    added += n
    if (n === 0) continue
    const now = getCurrentTimestamp()
    if (existingRow?.id != null) {
      await db.daily_data.update(existingRow.id, {
        content: merged,
        metadata: { ...(existingRow.metadata ?? {}), updated_at: now, deleted_at: undefined } as any,
      })
    } else {
      await db.daily_data.add({
        date: dateKey, category: CATEGORIES.HEALTH, subcategory: READINGS_SUBCATEGORY,
        content: merged, tags: ['nightscout'],
        metadata: { created_at: now, updated_at: now, user_id: 'default-user', version: 1, source: 'nightscout' },
      } as any)
    }
  }
  if (added > 0) announce()
  return added
}

// ─────────────────────────────────────────────────────────────────────────────
// 🌐 The one network call (GET only)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Ask a Nightscout site for one page. In the desktop/phone app this goes through
 * Tauri's HTTP plugin (Rust side), which is allowed ONLY to Nightscout's read paths
 * (/api/v1/entries…, see src-tauri/capabilities/default.json) and isn't subject to
 * the site's browser-CORS settings. In a plain browser it falls back to fetch().
 */
async function getPage(url: string): Promise<FetchPage> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { kind: 'offline' }
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 20000)
  try {
    let doFetch: typeof fetch = fetch
    try {
      const { isTauri } = await import('@tauri-apps/api/core')
      if (isTauri()) doFetch = (await import('@tauri-apps/plugin-http')).fetch as unknown as typeof fetch
    } catch { /* not in Tauri → plain fetch */ }
    const res = await doFetch(url, { method: 'GET', headers: { Accept: 'application/json' }, signal: ctl.signal })
    if (!res.ok) return { kind: 'http-error', status: res.status }
    return { kind: 'ok', body: await res.json() }
  } catch (e) {
    // A network failure (no wifi, site asleep, DNS) is the normal "offline" state.
    // Log the shape only, with the token hidden.
    console.warn('Nightscout: could not reach', redactUrl(url), '-', e instanceof Error ? e.name : 'error')
    return { kind: 'offline' }
  } finally {
    clearTimeout(timer)
  }
}

export type ImportSummary =
  | { kind: 'ok'; added: number; received: number; skipped: number; unit: string }
  | { kind: 'offline' }
  | { kind: 'not-allowed'; reason: string }
  | { kind: 'error'; message: string }

/** Import every reading between two moments, save them, and say what happened. */
export async function importNightscoutRange(fromMs: number, toMs: number): Promise<ImportSummary> {
  const settings = await loadNightscoutSettings()
  let outcome: ImportOutcome
  try {
    outcome = await fetchRange(settings, fromMs, toMs, getPage)
  } catch (e) {
    return { kind: 'error', message: e instanceof Error ? redactUrl(e.message) : 'Import failed.' }
  }
  if (outcome.kind !== 'ok') return outcome
  const added = await saveNightscoutReadings(outcome.result.readings)
  return { kind: 'ok', added, received: outcome.result.readings.length, skipped: outcome.result.skipped, unit: outcome.result.unit }
}
