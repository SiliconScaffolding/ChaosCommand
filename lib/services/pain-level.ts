/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Fable 5.2)
 *
 * 🌈 pain-level.ts — ONE place that answers "what level did this episode have?"
 *
 * CHA-772: episodes added through the MCP (chaos_add_entry) showed "🌈 /10" with no
 * number. Since 2026-10-30 a missing level says "level not recorded", and the MCP refuses
 * a new entry without one. This file is the other half: entries that are ALREADY stored.
 * An AI writing through the MCP before that guard could have saved the person's real
 * number in a shape the page didn't read:
 *   • as text:            painIntensity: "7"
 *   • under another name: severity: 7 / intensity: 7 / painLevel: 7 / level: 7
 * The page only read a numeric `painIntensity`, so those would show as "not recorded"
 * even though the number is sitting right there. We read it here instead of rewriting
 * anyone's stored entries: nothing on disk is changed, ever.
 *
 * What this never does: invent a number. No level in the entry → null → the page says
 * "level not recorded". Words like "moderate" are not turned into numbers, and a number
 * outside 0-10 is not a level on this scale, so it is ignored too.
 *
 * Pure: no React, no "@/" imports (the golden suite runs this with node).
 */

/** Field names an entry's level may be stored under. `painIntensity` is the app's own and wins. */
export const PAIN_LEVEL_FIELDS = ['painIntensity', 'severity', 'intensity', 'painLevel', 'level'] as const

/** A 0-10 number, from a number or from text that is only a number ("7", " 6.5 "). Otherwise null. */
function asLevel(value: unknown): number | null {
  let n: number
  if (typeof value === 'number') n = value
  else if (typeof value === 'string' && /^\s*\d+(\.\d+)?\s*$/.test(value)) n = Number(value)
  else return null
  return Number.isFinite(n) && n >= 0 && n <= 10 ? n : null
}

/** The episode's level (0-10), or null when the entry really has none. */
export function readPainLevel(entry: unknown): number | null {
  if (!entry || typeof entry !== 'object') return null
  for (const field of PAIN_LEVEL_FIELDS) {
    const level = asLevel((entry as Record<string, unknown>)[field])
    if (level !== null) return level
  }
  return null
}

/** What the chip says: "7/10", or the honest sentence when there is no number. Never a bare "/10". */
export function painLevelText(entry: unknown): string {
  const level = readPainLevel(entry)
  return level === null ? 'level not recorded' : `${level}/10`
}
