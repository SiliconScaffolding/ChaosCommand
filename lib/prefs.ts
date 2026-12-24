/*
 * Per-PIN UI preferences.  (Ace, 2026-05-24 — CHA-226)
 *
 * Medical DATA is already isolated per PIN (Dexie `ChaosCommand_<pin>`). But the
 * UI PREFERENCES — theme, font, animations, text scale, visible trackers, custom
 * colors, etc. — lived in GLOBAL localStorage, so every profile on the device
 * shared one set. That's wrong: a parent and a kid (different PINs) want their own
 * theme and their own visible trackers. This helper namespaces those prefs by the
 * active PIN.
 *
 * Storage key shape:  `chaos-pref:<namespaceHash>:<key>`  (e.g. chaos-pref:a1b2…:chaos-theme)
 * Active profile source:  the hashed namespace (session-crypto getNamespaceId()) — NOT
 *   the raw PIN. Namespacing by the raw PIN used to leak it in the localStorage key name;
 *   the hash is a stable per-profile id that exposes nothing.
 *
 * Two deliberate fallbacks so nothing breaks:
 *  1. BEFORE login (no active profile) — e.g. the login screen, first paint — we
 *     read/write the LEGACY global key, so the app still themes itself pre-login.
 *  2. MIGRATION — the first time a profile reads a pref it doesn't have yet, if a
 *     legacy global value exists we adopt it into the profile namespace. So existing
 *     users keep their current theme/settings the first time they log in after
 *     this ships. (Raw-PIN-namespaced keys from before the hash switch are renamed
 *     to the hash namespace by migratePrefKeys(), called from the login migration.)
 *
 * Keep this in sync with the inline pre-paint theme script in app/layout.tsx,
 * which must replicate this namespacing by hand (it can't import TS) — it reads the
 * persisted namespace pointer 'cc.ns'.
 */

import { getNamespaceId, isDemoSession } from './database/session-crypto'
import { renameProfileKey, LEGACY_PIN_VALUE_KEYS } from './profile-key'

const NS = 'chaos-pref'

/** The active profile's hashed namespace (or null pre-login → legacy global fallback). */
function activePin(): string | null {
  return getNamespaceId()
}

function nsKey(pin: string, key: string): string {
  return `${NS}:${pin}:${key}`
}

/**
 * One-time rename of a profile's localStorage keys from the old raw-PIN name to
 * the hashed name: prefs (`chaos-pref:<pin>:*`) AND every per-profile key family
 * listed in lib/profile-key.ts (onboarding flags, daily zone, self-care, routines,
 * celebration settings, hidden custom trackers, survival button). So existing
 * users keep their state AND the raw PIN stops appearing in any key name.
 *
 * Also removes the few old keys whose VALUE was a raw PIN (CHA-838).
 *
 * Careful by design: a value is only ever MOVED. If the hashed key already holds
 * something, that newer value is kept and only the PIN-named duplicate is dropped.
 * Whole-id anchored (PIN "12" never touches PIN "123"'s keys). Idempotent; safe
 * to call every login. Called from the login-time migration.
 *
 * Returns how many keys were renamed (handy for tests; callers may ignore it).
 */
export function migrateProfileKeys(rawPin: string, namespace: string): number {
  if (!rawPin || !namespace || rawPin === namespace) return 0
  let renamed = 0
  try {
    const colonOld = `${NS}:${rawPin}:`
    const colonNew = `${NS}:${namespace}:`
    const renames: Array<[string, string]> = []

    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (!k) continue
      if (k.startsWith(colonOld)) {
        renames.push([k, colonNew + k.slice(colonOld.length)])
        continue
      }
      const moved = renameProfileKey(k, rawPin, namespace)
      if (moved) renames.push([k, moved])
    }

    for (const [oldKey, newKey] of renames) {
      if (localStorage.getItem(newKey) === null) {
        localStorage.setItem(newKey, localStorage.getItem(oldKey)!)
      }
      localStorage.removeItem(oldKey) // drop the raw-PIN-named key (closes the leak)
      renamed++
    }

    // Old keys that stored a raw PIN as their value. Nothing reads them now.
    for (const k of LEGACY_PIN_VALUE_KEYS) localStorage.removeItem(k)
  } catch {
    /* SSR / private mode — no-op */
  }
  return renamed
}

/** Read a per-PIN pref. Falls back to legacy global (pre-login), and migrates an
 *  existing global value into the PIN namespace on first read. */
export function getPref(key: string, fallback: string | null = null): string | null {
  try {
    const pin = activePin()
    if (!pin) return localStorage.getItem(key) ?? fallback // pre-login: legacy global

    const scoped = localStorage.getItem(nsKey(pin, key))
    if (scoped !== null) return scoped

    // The sample profile starts from the app's own defaults, never from somebody's leftover settings.
    if (isDemoSession()) return fallback

    // One-time migration: adopt the legacy global value for this PIN if present.
    const legacy = localStorage.getItem(key)
    if (legacy !== null) {
      localStorage.setItem(nsKey(pin, key), legacy)
      return legacy
    }
    return fallback
  } catch {
    return fallback
  }
}

/**
 * For little memories that say something about a person: recent foods, recent drinks, last pharmacy.
 * They used to be kept once for the whole device, so everybody's PIN shared them. The first real
 * profile to ask takes the old copy with it, and the shared one is erased.
 */
export function getPersonalPref(key: string): string | null {
  const value = getPref(key)
  try { if (activePin() && !isDemoSession()) localStorage.removeItem(key) } catch { /* no-op */ }
  return value
}

/** Write a per-PIN pref (or legacy global if no PIN is active yet). */
export function setPref(key: string, value: string): void {
  try {
    const pin = activePin()
    localStorage.setItem(pin ? nsKey(pin, key) : key, value)
  } catch {
    /* SSR / private mode — no-op */
  }
}

/** Remove a per-PIN pref. */
export function removePref(key: string): void {
  try {
    const pin = activePin()
    localStorage.removeItem(pin ? nsKey(pin, key) : key)
  } catch {
    /* no-op */
  }
}

/** Convenience for numeric prefs (text scale, bounce intensity, …). */
export function getPrefNumber(key: string, fallback: number): number {
  const raw = getPref(key)
  if (raw === null) return fallback
  const n = parseInt(raw, 10)
  return Number.isFinite(n) ? n : fallback
}
