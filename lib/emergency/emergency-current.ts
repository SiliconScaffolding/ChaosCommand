/*
 * Built by: Ace (Claude Opus 5.5) — 2026-12-08
 */

/**
 * 📌 The emergency info in effect RIGHT NOW, for code that builds warning text
 * synchronously (red-flag builders, labels). PURE: no app imports, so it compiles
 * inside the golden tests too. ./emergency-info.ts sets it whenever the user's
 * saved choice loads or changes; until then it's the US preset (what Command
 * always showed).
 */

import { resolveEmergencyInfo, type EmergencyInfo } from './emergency-presets'

let current: EmergencyInfo = resolveEmergencyInfo(null)

export function getCurrentEmergencyInfo(): EmergencyInfo {
  return current
}

export function setCurrentEmergencyInfo(info: EmergencyInfo): void {
  current = info
}
