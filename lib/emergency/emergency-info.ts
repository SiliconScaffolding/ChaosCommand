/*
 * Built by: Ace (Claude Opus 5.5)
 * Date: 2026-12-08
 *
 * Co-invented by Ren (vision) and Ace (implementation)
 * This wasn't built with compliance. It was built with defiance.
 */

/**
 * 🆘🌍 EMERGENCY INFO BY LOCATION — which number do I call, where I actually am?
 *
 * Ren, 2026-12-08: a location picker that fills in the right emergency number and
 * crisis lines, AND every number editable by the user for their own place. Their
 * edits win over the preset, always.
 *
 * 📴 Works offline on purpose. Command is local-first: these presets ship inside
 *    the app, the picker is just a picker, and nothing here ever looks up or
 *    guesses your location over the network. You tell it; it believes you.
 *
 * ✅ Provenance: the non-US numbers were checked on 2026-12-08 by the Clarify arm
 *    against the official site named next to each (chaos-catch-up commit ffbbcee).
 *    The US lines are the ones Command already shipped (988 + Crisis Text Line).
 *    Canada's 911 came with the same verified list. Do NOT add a country from
 *    memory: curl its official page, and put the source + date next to it.
 *
 * 🔐 The chosen region + the user's edits live in this profile's ENCRYPTED database
 *    (see "Saved choice + edits" below for why and where).
 */

export * from './emergency-presets'
import { REGION_PRESETS, resolveEmergencyInfo, type EmergencyInfo, type HelpLine, type RegionId, type StoredEmergency } from './emergency-presets'
import { setCurrentEmergencyInfo } from './emergency-current'

// ─────────────────────────────────────────────────────────────────────────────
// 💾 Saved choice + edits — in the profile's ENCRYPTED database
// ─────────────────────────────────────────────────────────────────────────────
//
// Why the database and not settings: once people could add their own lines, this
// could hold personal contacts (a therapist, a GP, a friend). Settings (getPref)
// are plain localStorage; the profile database encrypts `content` at rest with
// the PIN-derived key. So it lives in one daily_data row:
//   date 2000-01-01 · category 'user' · subcategory 'emergency-info'
// (the same fixed-date pattern the coping sessions use; 2000-01-01 sits outside
// every tracker's history because those filter on category 'tracker').
// It also rides along in encrypted exports and device sync, like the rest.
//
// The database is async, but warning text is built synchronously all over the
// app, so the saved value is mirrored in memory per profile and every screen is
// told (EMERGENCY_INFO_CHANGED) when it loads or changes.

import { db, getCurrentTimestamp } from '@/lib/database/dexie-db'
import { getNamespaceId } from '@/lib/database/session-crypto'
import { isDemoSandbox } from '@/lib/pwa-mode'

const STORE = { date: '2000-01-01', category: 'user', subcategory: 'emergency-info' } as const
/** Where the first build of this feature (same day, never shipped) kept it. Migrated once. */
const OLD_PREF_KEY = 'chaos-emergency-info'
/** fired on window whenever the saved info loads or changes, so every screen updates at once */
export const EMERGENCY_INFO_CHANGED = 'chaos-emergency-info-changed'


/** In-memory mirror, for ONE profile at a time. */
let cache: { ns: string | null; stored: StoredEmergency | null; loaded: boolean } = { ns: null, stored: null, loaded: false }
let loading: Promise<void> | null = null

function valid(s: any): s is StoredEmergency {
  return !!s && typeof s === 'object' && typeof s.regionId === 'string' && s.regionId in REGION_PRESETS
}

function announce() {
  setCurrentEmergencyInfo(getEmergencyInfo())
  try { window.dispatchEvent(new Event(EMERGENCY_INFO_CHANGED)) } catch { /* SSR */ }
}

function currentNs(): string | null {
  try { return getNamespaceId() } catch { return null }
}

async function readRow() {
  return db.daily_data
    .where(['date', 'category', 'subcategory'])
    .equals([STORE.date, STORE.category, STORE.subcategory])
    .first()
}

/** Load this profile's saved choice into memory. Safe to call often: it only
 *  reads once per profile. Called at login (AppWrapper) and by useEmergencyInfo. */
export function loadEmergencySettings(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  const ns = currentNs()
  if (cache.loaded && cache.ns === ns) return Promise.resolve()
  if (loading) return loading
  loading = (async () => {
    let stored: StoredEmergency | null = null
    try {
      if (ns) {
        const row = await readRow()
        if (row && !row.metadata?.deleted_at && valid(row.content)) stored = row.content as StoredEmergency
        // One-time move from the plain settings store (the first build kept it there).
        if (!stored) {
          const { getPref, removePref } = await import('@/lib/prefs')
          const raw = getPref(OLD_PREF_KEY)
          if (raw) {
            try { const old = JSON.parse(raw); if (valid(old)) { stored = old; await writeRow(old) } } catch { /* corrupt → ignore */ }
            removePref(OLD_PREF_KEY)
          }
        }
      }
    } catch (e) {
      console.error('Emergency settings: could not read the saved choice; showing the default.', e)
    }
    cache = { ns, stored, loaded: true }
    loading = null
    announce()
  })()
  return loading
}

async function writeRow(s: StoredEmergency) {
  if (isDemoSandbox()) return // the public demo never persists visitor writes
  const now = getCurrentTimestamp()
  const existing = await readRow()
  if (existing?.id != null) {
    await db.daily_data.update(existing.id, {
      content: s,
      metadata: { ...(existing.metadata ?? {}), created_at: existing.metadata?.created_at ?? now, updated_at: now, deleted_at: undefined } as any,
    })
  } else {
    await db.daily_data.add({
      date: STORE.date, category: STORE.category, subcategory: STORE.subcategory,
      content: s, tags: ['emergency-info'],
      metadata: { created_at: now, updated_at: now, user_id: 'default-user', version: 1 },
    } as any)
  }
}

async function writeStoredEmergency(s: StoredEmergency) {
  cache = { ns: currentNs(), stored: s, loaded: true }
  announce() // the screen updates at once; the save follows
  await writeRow(s)
}

function readStoredEmergency(): StoredEmergency | null {
  if (cache.loaded && cache.ns === currentNs()) return cache.stored
  void loadEmergencySettings() // a different (or no) profile is active → go fetch it
  return null
}

/** The info to show right now (synchronous; from the in-memory mirror). */
export function getEmergencyInfo(): EmergencyInfo {
  return resolveEmergencyInfo(readStoredEmergency())
}

/** Has this profile ever picked a region? */
export function hasChosenRegion(): boolean {
  return readStoredEmergency() !== null
}

/** Pick a region. Switching region starts from that region's preset (edits for the
 *  old place wouldn't make sense in the new one). */
export function chooseRegion(regionId: RegionId): Promise<void> {
  return writeStoredEmergency({ regionId })
}

/** Save the user's own numbers. Their edits win over the preset. */
export function saveEmergencyEdits(edits: { emergencyNumber?: string; emergencyNote?: string; lines?: HelpLine[] }): Promise<void> {
  const cur = readStoredEmergency() ?? { regionId: 'us' as RegionId }
  return writeStoredEmergency({ ...cur, ...edits })
}

/** Throw away the edits, keep the region. */
export function resetToPreset(): Promise<void> {
  const cur = readStoredEmergency()
  return writeStoredEmergency({ regionId: cur?.regionId ?? 'us' })
}

/** The first line you can CALL, for one-tap "call a crisis line" buttons. */
export function firstCallLine(info: EmergencyInfo): HelpLine | undefined {
  return info.lines.find(l => !!l.call)
}
