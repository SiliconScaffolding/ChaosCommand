/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 🌈 rating.ts — ONE answer, for every tracker, to "what number did this entry get?"
 *
 * 2026-12-10: an arm back-filled 48 entries through the MCP and, on purpose, left the
 * level BLANK wherever the source log didn't give one (an AI must never invent a number
 * about someone's body). The pages then said:
 *   • "🌈 /10"            ← a badge printing `${null}/10`
 *   • "Avg level 0 · Peak 0" ← blank counted as a zero
 * A blank is not a zero. Zero is a real answer ("no gremlins today 🌈"); blank means
 * nobody rated it. So:
 *   • a blank shows as "not rated" (never "/10", never 0)
 *   • averages, peaks and charts use ONLY rated entries, and say how many were left out
 *
 * What counts as a rating: a finite number, or text that is only a number ("7"), inside
 * 0…max. Anything else (null, undefined, "", "moderate", 15 on a 10-scale) is "not rated".
 * Nothing here ever changes a stored entry.
 *
 * Pure: no React, no "@/" imports, so the golden suite runs it with plain node.
 */

/** The number this value stands for on a 0…max scale, or null when it isn't a rating. */
export function readRating(value: unknown, max = 10): number | null {
  let n: number
  if (typeof value === 'number') n = value
  else if (typeof value === 'string' && /^\s*-?\d+(\.\d+)?\s*$/.test(value)) n = Number(value)
  else return null
  return Number.isFinite(n) && n >= 0 && n <= max ? n : null
}

/** The first field (in order) holding a real rating. For trackers that renamed their level field over time. */
export function readRatingFrom(entry: unknown, fields: readonly string[], max = 10): number | null {
  if (!entry || typeof entry !== 'object') return null
  for (const f of fields) {
    const r = readRating((entry as Record<string, unknown>)[f], max)
    if (r !== null) return r
  }
  return null
}

/** True when this value is a real rating. */
export const isRated = (value: unknown, max = 10): boolean => readRating(value, max) !== null

/** The words for a blank, used everywhere so it reads the same on every page. */
export const NOT_RATED = 'not rated'

/** What a chip says: "7/10", or "not rated". Never a bare "/10". */
export function ratingText(value: unknown, max = 10): string {
  const r = readRating(value, max)
  return r === null ? NOT_RATED : `${r}/${max}`
}

export interface RatingSummary {
  /** Entries that had a real rating. */
  rated: number
  /** Entries left out of the maths because nobody rated them. */
  unrated: number
  /** Average of the RATED entries only, one decimal place. null when none were rated. */
  avg: number | null
  /** Highest rating. null when none were rated. */
  peak: number | null
  /** Lowest rating. null when none were rated. */
  low: number | null
}

/** Average / peak / low over the rated values only. Blanks are counted, never averaged. */
export function summarizeRatings(values: readonly unknown[], max = 10): RatingSummary {
  const nums: number[] = []
  for (const v of values) {
    const r = readRating(v, max)
    if (r !== null) nums.push(r)
  }
  const rated = nums.length
  return {
    rated,
    unrated: values.length - rated,
    avg: rated ? Math.round((nums.reduce((s, n) => s + n, 0) / rated) * 10) / 10 : null,
    peak: rated ? Math.max(...nums) : null,
    low: rated ? Math.min(...nums) : null,
  }
}

/** A stat for a tile: the number, or "—" when there is nothing rated to show. Never 0-for-nothing. */
export function statText(n: number | null | undefined, digits?: number): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—'
  return digits === undefined ? String(n) : n.toFixed(digits)
}

/**
 * The small line under an average, so a reader knows what it's an average OF.
 *   all rated      → "avg of 5 rated"
 *   some blank     → "avg of 3 rated · 6 not rated"
 *   none rated     → "none of 9 rated yet"
 *   nothing at all → ""
 */
export function ratedOfText(s: Pick<RatingSummary, 'rated' | 'unrated'>): string {
  if (s.rated === 0 && s.unrated === 0) return ''
  if (s.rated === 0) return `none of ${s.unrated} rated yet`
  return s.unrated > 0 ? `avg of ${s.rated} rated · ${s.unrated} ${NOT_RATED}` : `avg of ${s.rated} rated`
}
