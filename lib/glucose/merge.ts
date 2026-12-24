/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 🧩 FILING READINGS INTO DAYS, idempotently.
 *
 * Pure functions, no database, so the goldens can prove the promises:
 *  - readings are filed under their own local day, as [minute, mg/dL(, flag)], sorted by minute
 *  - the key is (source, minute): importing the same file twice changes nothing
 *  - other sources on the same day are never touched
 *
 * Two readings for the same source and minute: inside one file, the FIRST one wins
 * (this happens on the night the clocks go back, when 1:30 happens twice; see the arm
 * notes). Between a file and what's already stored, the FILE wins, so re-importing a
 * corrected export does correct it, and re-importing the same export is a no-op.
 */

import type { EdgeFlag, GlucoseDayContent, GlucoseSource, ParsedReading, StoredReading } from './types'

const toStored = (r: { minute: number; mgdl: number; flag?: EdgeFlag }): StoredReading =>
  r.flag ? [r.minute, r.mgdl, r.flag] : [r.minute, r.mgdl]

const sameReading = (a: StoredReading, b: StoredReading) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2]

/** Group parsed readings by day, one per minute (first wins), each day sorted by minute. */
export function groupByDay(readings: ParsedReading[]): Map<string, StoredReading[]> {
  const days = new Map<string, Map<number, StoredReading>>()
  for (const r of readings) {
    let day = days.get(r.day)
    if (!day) days.set(r.day, (day = new Map()))
    if (!day.has(r.minute)) day.set(r.minute, toStored(r))
  }
  const out = new Map<string, StoredReading[]>()
  for (const [d, m] of [...days.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    out.set(d, [...m.values()].sort((a, b) => a[0] - b[0]))
  }
  return out
}

/** Whatever is stored → a clean GlucoseDayContent (tolerates a JSON string or nothing). */
export function readDayContent(content: unknown): GlucoseDayContent {
  let c: any = content
  if (typeof c === 'string') { try { c = JSON.parse(c) } catch { c = null } }
  const sources = c && typeof c === 'object' && c.sources && typeof c.sources === 'object' ? c.sources : {}
  // Any other fields someone later adds to the day are carried along untouched.
  const clean: GlucoseDayContent = { ...(c && typeof c === 'object' ? c : {}), sources: {} }
  for (const [k, list] of Object.entries(sources)) {
    if (Array.isArray(list)) (clean.sources as any)[k] = list.filter(x => Array.isArray(x) && typeof x[0] === 'number' && typeof x[1] === 'number')
  }
  return clean
}

/**
 * Merge one source's readings for a day into what's stored.
 * Returns the new content and whether anything actually changed.
 */
export function mergeDay(existing: unknown, source: GlucoseSource, incoming: StoredReading[]): { content: GlucoseDayContent; changed: boolean; added: number; updated: number } {
  const content = readDayContent(existing)
  const byMinute = new Map<number, StoredReading>()
  for (const r of content.sources[source] ?? []) byMinute.set(r[0], r)
  let added = 0, updated = 0
  for (const r of incoming) {
    const old = byMinute.get(r[0])
    if (!old) added++
    else if (!sameReading(old, r)) updated++
    else continue
    byMinute.set(r[0], r)
  }
  if (added + updated === 0) return { content, changed: false, added: 0, updated: 0 }
  content.sources[source] = [...byMinute.values()].sort((a, b) => a[0] - b[0])
  return { content, changed: true, added, updated }
}

/** Combine several stored copies of one day (older app versions or sync can leave two rows). */
export function combineDayContents(contents: unknown[]): GlucoseDayContent {
  let acc: GlucoseDayContent = { sources: {} }
  for (const c of contents) {
    const day = readDayContent(c)
    for (const [src, list] of Object.entries(day.sources)) {
      acc = mergeDay(acc, src as GlucoseSource, list as StoredReading[]).content
    }
  }
  return acc
}

/** What the confirmation line says before anything is saved. */
export interface ImportSummary {
  readings: number
  firstDay: string | null
  lastDay: string | null
  days: number
  low: number
  high: number
  /** Numeric readings under 40 mg/dL. Real lows are real; this is just so they're seen. */
  under40: number
}

export function summarize(readings: ParsedReading[]): ImportSummary {
  const grouped = groupByDay(readings)
  const days = [...grouped.keys()]
  let n = 0, low = 0, high = 0, under40 = 0
  for (const list of grouped.values()) {
    for (const r of list) {
      n++
      if (r[2] === 'lo') low++
      else if (r[2] === 'hi') high++
      else if (r[1] < 40) under40++
    }
  }
  return { readings: n, firstDay: days[0] ?? null, lastDay: days[days.length - 1] ?? null, days: days.length, low, high, under40 }
}
