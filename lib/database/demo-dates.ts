/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * 📅 THE DEMO IS ALWAYS "LATELY".
 *
 * The sample data was recorded in the spring of 2026. Every screen looks at the last 30 to 90 days,
 * so on its real dates the demo looks empty. We slide the whole thing forward so its last day is
 * today. That used to happen once, when the demo was first laid down; open it again in March and
 * it was still sitting in December (Ren spotted it, 2026-12-24). Now it checks every time.
 *
 * Whole calendar days, counted where the person is. PURE, so the golden suite can test it.
 */

import { formatDateForStorage } from '../utils/local-day'

const STARTS_WITH_DAY = /^(\d{4})-(\d{2})-(\d{2})/
const dayNumber = (day: string): number => {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000)
}
const dayFromNumber = (n: number): string => {
  const d = new Date(n * 86_400_000)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

/** Every date in here, however deep, moved by this many days. The time of day stays as it was. */
export function slideDates(v: any, days: number): any {
  if (typeof v === 'string') {
    if (STARTS_WITH_DAY.test(v)) return dayFromNumber(dayNumber(v) + days) + v.slice(10)
    // Sleep, drinks, movement and a few others save the whole entry packed up as text. The dates inside
    // have to move too, or the row says December and the entry in it still says May. (Lumen's catch.)
    if (/^\s*[{[]/.test(v)) { try { return JSON.stringify(slideDates(JSON.parse(v), days)) } catch { return v } }
    return v
  }
  if (Array.isArray(v)) return v.map(x => slideDates(x, days))
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, slideDates(x, days)]))
  return v
}

/** The sample rows, ending today. (Rows parked on 2000-01-01 are settings, and stay parked.) */
export function demoEndingToday(rows: any[], now: Date = new Date()): any[] {
  const real = rows.map(r => String(r.date || '')).filter(d => STARTS_WITH_DAY.test(d) && d > '2001').sort()
  if (!real.length) return rows
  const days = dayNumber(formatDateForStorage(now)) - dayNumber(real[real.length - 1])
  return rows.map(r => (String(r.date) > '2001' ? { ...r, date: slideDates(r.date, days), content: slideDates(r.content, days) } : r))
}

/** Was the demo laid down on some other day? (No note of the day counts as yes.) */
export const demoIsOld = (laidDownOn: string | null, now: Date = new Date()): boolean => laidDownOn !== formatDateForStorage(now)
