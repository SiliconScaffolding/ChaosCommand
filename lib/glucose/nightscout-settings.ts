/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5 built the lockbox 12-23, Opus 5.6 moved it here 12-24)
 *
 * 🔐 WHERE THE NIGHTSCOUT ADDRESS AND TOKEN LIVE: inside the PIN-encrypted profile, not in plain
 * browser storage, because that token is a key to somebody's glucose.
 *
 * One row: date 2000-01-01 · category 'user' · subcategory 'nightscout-settings'.
 * The row never leaves this device: exports and sync skip it (migration-helper.ts), and an AI
 * helper can't read it (mcp-bridge.ts). On a new device you paste the token again.
 */

import { db, getCurrentTimestamp } from '@/lib/database/dexie-db'

export const NIGHTSCOUT_SETTINGS_SUBCATEGORY = 'nightscout-settings'
const KEY = ['2000-01-01', 'user', NIGHTSCOUT_SETTINGS_SUBCATEGORY] as const

export interface NightscoutSettings { on: boolean; site: string; token: string }
const OFF: NightscoutSettings = { on: false, site: '', token: '' }

const findRow = () => db.daily_data.where('[date+category+subcategory]').equals([...KEY]).first()

/** Nothing saved, or unreadable, means OFF. */
export async function loadNightscoutSettings(): Promise<NightscoutSettings> {
  try {
    const row = await findRow()
    const c = row && !row.metadata?.deleted_at ? (row.content as Partial<NightscoutSettings>) : null
    return c ? { on: c.on === true, site: String(c.site || ''), token: String(c.token || '') } : { ...OFF }
  } catch {
    console.error('Nightscout: saved settings could not be read, so it stays off.') // no details: the row holds the token
    return { ...OFF }
  }
}

export async function saveNightscoutSettings(content: NightscoutSettings): Promise<void> {
  const now = getCurrentTimestamp()
  const row = await findRow()
  if (row?.id != null) {
    await db.daily_data.update(row.id, { content, metadata: { ...row.metadata, created_at: row.metadata?.created_at || now, updated_at: now, deleted_at: undefined } as any })
  } else {
    await db.daily_data.add({ date: KEY[0], category: KEY[1], subcategory: KEY[2], content, tags: [], metadata: { created_at: now, updated_at: now, user_id: 'default' } } as any)
  }
}

/** Really gone, not just hidden. */
export async function forgetNightscoutSettings(): Promise<void> {
  const row = await findRow()
  if (row?.id != null) await db.daily_data.delete(row.id)
}
