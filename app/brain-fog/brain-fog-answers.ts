/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5), 2026-12-24 (Mind audit)
 *
 * 🌫️ BRAIN FOG: "Other" should say WHAT.
 *
 * Ticking "Other" used to save the literal word "Other", which tells a doctor nothing, and
 * symptoms had no "something else" at all while the form demanded at least one. Now whatever
 * you type is saved in your words. Ticking "Other" and typing nothing still saves "Other"
 * (you did say there was something), never a made-up answer.
 *
 * Pure: no "@/" imports, so the golden suite runs it with node.
 */

export const OTHER = 'Other'

/** Split what someone typed ("tiredness, the heat") into tidy answers. */
export const typedAnswers = (typed: string): string[] =>
  typed.split(',').map(s => s.trim()).filter(Boolean)

/** Ticked items + typed words. Typed words replace the bare "Other". */
export function withTypedOther(ticked: string[], typed: string): string[] {
  const words = typedAnswers(typed)
  const base = words.length ? ticked.filter(t => t !== OTHER) : ticked
  return [...new Set([...base, ...words])]
}

/** The usual list, plus anything this entry already has in its own words, so editing never hides them. */
export const withExtras = (list: readonly string[], chosen: string[]): string[] =>
  [...list, ...chosen.filter(c => !list.includes(c))]
