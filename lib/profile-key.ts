/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace
 *
 * 🔑 PROFILE KEY — the one place that decides what goes into a storage name.
 *
 * WHY THIS FILE EXISTS (CHA-838): several helpers used to build localStorage key
 * names (and one path built a database name) straight from the PIN the user typed,
 * e.g. `chaos-routines-<PIN>`. Anyone who opened devtools could read the PIN off
 * the list of keys. A PIN must never appear in the NAME of anything we store.
 *
 * THE RULE: every per-profile storage name uses `profileKeyId()`, which is the
 * profile's HASHED namespace id (see lib/database/session-crypto.ts). Nobody
 * builds a key from the PIN, ever. If you add a new per-profile key family, add
 * its prefix to PROFILE_KEY_FAMILIES below so that:
 *   1. the login-time rename (lib/prefs.ts → migrateProfileKeys) carries existing
 *      users' old PIN-named keys over to the hashed name, and
 *   2. the leak test (lib/services/pin-leak.golden.test.ts) covers it.
 *
 * Relative imports only (no "@/…") so the plain-node golden tests can load this.
 */

import { getNamespaceId } from './database/session-crypto'

/**
 * What a key gets named when nobody is unlocked. It matches no real profile, so a
 * read finds nothing and a stray write can't land in (or reveal) anyone's profile.
 */
export const NO_PROFILE_ID = 'locked'

/**
 * The id to put in a per-profile storage name: the hashed namespace of whoever is
 * unlocked right now. NEVER the PIN.
 */
export function profileKeyId(): string {
  return getNamespaceId() ?? NO_PROFILE_ID
}

/**
 * Every localStorage key family that carries a profile id in its name.
 *
 *   sep '-' : `<prefix>-<id>`  or  `<prefix>-<id>-<more>`   (e.g. a date on the end)
 *   sep '_' : `<prefix>_<id>`  exactly
 *
 * `synced: true` = the family travels in backups and device-to-device sync
 * (lib/database/migration-helper.ts), so imports have to re-name it too.
 */
export interface ProfileKeyFamily {
  prefix: string
  sep: '-' | '_'
  synced?: boolean
  /** synced keys only: the name ends in a day, `<prefix>-<id>-YYYY-MM-DD` */
  dated?: boolean
}

export const PROFILE_KEY_FAMILIES: readonly ProfileKeyFamily[] = [
  // onboarding / first-run flags
  { prefix: 'chaos-onboarding-complete', sep: '-' },
  { prefix: 'chaos-personalization-prompted', sep: '-' },
  { prefix: 'chaos-celebration-defaults-applied', sep: '-' },
  // command zone (daily tasks, gear, self-care, schedule)
  { prefix: 'daily-tasks', sep: '-', synced: true, dated: true },
  { prefix: 'gear-check', sep: '-', synced: true, dated: true },
  { prefix: 'gear-items', sep: '-', synced: true },
  { prefix: 'schedule', sep: '-', synced: true },
  { prefix: 'selfcare-items', sep: '-', synced: true },
  { prefix: 'selfcare-state', sep: '-', synced: true, dated: true },
  // customize panels
  { prefix: 'chaos-custom-trackers-hidden', sep: '-', synced: true },
  { prefix: 'chaos-celebration-disabled', sep: '-', synced: true },
  // routines
  { prefix: 'chaos-routines', sep: '-', synced: true },
  { prefix: 'chaos-routine-run', sep: '-' },
  { prefix: 'chaos-routine-cleared', sep: '-' },
  { prefix: 'chaos-routine-skipped', sep: '-' },
  // survival button (older underscore style)
  { prefix: 'survivalCount', sep: '_', synced: true },
  { prefix: 'lastCheckedDate', sep: '_', synced: true },
  { prefix: 'survivalChecked', sep: '_', synced: true },
  { prefix: 'chaos-survival-migrated', sep: '_' },
]

/**
 * If `key` is one of our per-profile keys written under the id `fromId`, return
 * the same key re-named for `toId`. Otherwise null (not ours / a different id).
 * Anchored on the whole id, so id "12" never matches a key that belongs to "123".
 */
export function renameProfileKey(key: string, fromId: string, toId: string): string | null {
  if (!fromId) return null
  for (const f of PROFILE_KEY_FAMILIES) {
    const stem = `${f.prefix}${f.sep}${fromId}`
    if (key === stem) return `${f.prefix}${f.sep}${toId}`
    if (f.sep === '-' && key.startsWith(`${stem}-`)) {
      return `${f.prefix}-${toId}${key.slice(stem.length)}`
    }
  }
  return null
}

/**
 * For IMPORTS (a backup file, or data arriving from a paired device): take a
 * synced key written under ANY id and re-name it for `toId`.
 *
 * Why "any id": a backup made by an older version of the app named these keys
 * with the raw PIN. We can't tell a PIN from another id by looking, and the rows
 * in the same file all land in the profile that's unlocked right now anyway, so
 * the small settings that travel with them do too. That way an old backup still
 * restores AND its PIN-named keys are never written back to this device.
 *
 * Returns null for a key that isn't one of the synced families (caller skips it).
 */
export function rekeyImportedKey(key: string, toId: string): string | null {
  // Longest prefix first, so "selfcare-items" can never be mistaken for a shorter family.
  const families = PROFILE_KEY_FAMILIES.filter(f => f.synced)
    .slice()
    .sort((a, b) => b.prefix.length - a.prefix.length)
  for (const f of families) {
    const lead = `${f.prefix}${f.sep}`
    if (!key.startsWith(lead)) continue
    const rest = key.slice(lead.length)
    if (!rest) return null
    if (!f.dated) return `${lead}${toId}` // everything after the prefix was the old id
    // Dated: keep ONLY the trailing day. Read from the end, because a PIN is free
    // text and may itself contain a dash.
    const day = rest.match(/-(\d{4}-\d{2}-\d{2})$/)
    return day ? `${lead}${toId}-${day[1]}` : null
  }
  return null
}

/**
 * Old single keys that held a raw PIN (or a list of PINs) as their VALUE. Nothing
 * reads them any more; they are removed at login so the PIN stops sitting there.
 *   chaos-user-pin / currentUserPin : the pre-encryption "who is logged in" store
 *   chaos-test-pins                 : the developer test-profile tool's PIN list
 */
export const LEGACY_PIN_VALUE_KEYS: readonly string[] = [
  'chaos-user-pin',
  'currentUserPin',
  'chaos-test-pins',
]
