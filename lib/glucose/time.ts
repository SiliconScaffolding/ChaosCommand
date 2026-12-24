/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 🕰️ WHICH DAY, WHICH MINUTE: turning a CGM timestamp into the person's own day.
 *
 * Two kinds of timestamp show up in CGM files, and they need opposite handling:
 *
 *  1. WALL-CLOCK text ("2026-12-24T21:40:00", "12-24-2026 21:40"). Clarity, LibreView,
 *     xDrip and Tidepool's "Local Time" are already the time on the person's clock.
 *     We read the digits straight off the text: no Date object, no time zone, so the
 *     UTC day-shift bug this app has had (new Date('YYYY-MM-DD') = midnight in London)
 *     can't happen, and neither can a DST surprise.
 *
 *  2. INSTANTS (Nightscout's `date` in epoch ms, anything ending in Z or +hh:mm).
 *     Those are a moment in time, so we ask "what did the clock say WHERE THE PERSON
 *     IS": the device's own zone by default, or an IANA zone when one is given.
 *
 * Kept free of app imports so the golden tests can load it directly.
 */

const pad = (n: number) => String(n).padStart(2, '0')

/** 'YYYY-MM-DD' from numbers. */
export function dayString(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`
}

export interface LocalStamp {
  day: string
  minute: number
}

/** Date order for slash/dash dates whose year comes last. */
export type DayOrder = 'mdy' | 'dmy'

function validParts(y: number, mo: number, d: number, h: number, mi: number): boolean {
  return y >= 1970 && y <= 2200 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && h >= 0 && h <= 23 && mi >= 0 && mi <= 59
}

function to24h(h: number, ampm: string | undefined): number {
  if (!ampm) return h
  const pm = /^p/i.test(ampm)
  if (h === 12) return pm ? 12 : 0
  return pm ? h + 12 : h
}

const ISO_RE = /^\s*(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})[T ]+(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(AM|PM|am|pm)?\s*(Z|[+-]\d{2}:?\d{2})?\s*$/
const YEAR_LAST_RE = /^\s*(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})[T ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM|am|pm)?\s*$/

/**
 * Read a timestamp. Wall-clock text comes back exactly as written.
 * A timestamp that carries Z or an offset is an instant, so it is converted to the
 * person's local clock (device zone, or `timeZone` if given).
 * Returns null if this isn't a timestamp we can read with certainty.
 */
export function readTimestamp(raw: string, order: DayOrder = 'mdy', timeZone?: string): LocalStamp | null {
  const s = String(raw ?? '').trim()
  if (!s) return null

  let m = ISO_RE.exec(s)
  if (m) {
    const [, y, mo, d, h, mi, , ampm, zone] = m
    if (zone) {
      const ms = Date.parse(s.replace(' ', 'T'))
      return Number.isFinite(ms) ? instantToLocal(ms, timeZone) : null
    }
    const H = to24h(+h, ampm)
    if (!validParts(+y, +mo, +d, H, +mi)) return null
    return { day: dayString(+y, +mo, +d), minute: H * 60 + +mi }
  }

  m = YEAR_LAST_RE.exec(s)
  if (m) {
    const [, a, b, y, h, mi, , ampm] = m
    const [mo, d] = order === 'dmy' ? [+b, +a] : [+a, +b]
    const H = to24h(+h, ampm)
    if (!validParts(+y, mo, d, H, +mi)) return null
    return { day: dayString(+y, mo, d), minute: H * 60 + +mi }
  }
  return null
}

/**
 * For year-last dates (LibreView, xDrip): is it month-first or day-first?
 * If any first number is over 12 it must be a day (→ dmy); if any second number is,
 * month-first (→ mdy). If the file never says, we assume month-first, which is what
 * US LibreView exports use. Documented in the arm notes.
 */
export function detectDayOrder(stamps: string[], fallback: DayOrder = 'mdy'): DayOrder {
  for (const s of stamps) {
    const m = YEAR_LAST_RE.exec(String(s ?? ''))
    if (!m) continue
    if (+m[1] > 12) return 'dmy'
    if (+m[2] > 12) return 'mdy'
  }
  return fallback
}

/**
 * An instant (epoch ms) → the day and minute on the person's clock.
 * No timeZone: the device's own zone (what formatDateForStorage uses for "today").
 * With an IANA zone ('America/Denver'): that zone, via Intl.
 */
export function instantToLocal(ms: number, timeZone?: string): LocalStamp {
  if (!timeZone) {
    const d = new Date(ms)
    return { day: dayString(d.getFullYear(), d.getMonth() + 1, d.getDate()), minute: d.getHours() * 60 + d.getMinutes() }
  }
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(ms))
  const get = (t: string) => Number(parts.find(p => p.type === t)?.value)
  return { day: dayString(get('year'), get('month'), get('day')), minute: (get('hour') % 24) * 60 + get('minute') }
}

/**
 * An instant plus "the clock there was N minutes off UTC" (Tidepool's timezoneOffset)
 * → that clock's day and minute. Pure arithmetic, no zone database needed.
 */
export function instantWithOffsetToLocal(ms: number, offsetMinutes: number): LocalStamp {
  const d = new Date(ms + offsetMinutes * 60_000)
  return { day: dayString(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()), minute: d.getUTCHours() * 60 + d.getUTCMinutes() }
}

/**
 * An Excel date number (days since 1899-12-30, the fraction is the time of day) → wall clock.
 * Spreadsheet dates have no zone; they are whatever the column says. Tidepool's
 * "Local Time" column is the person's local clock.
 */
export function excelSerialToLocal(serial: number): LocalStamp | null {
  if (!Number.isFinite(serial)) return null
  let days = Math.floor(serial)
  let seconds = Math.round((serial - days) * 86400)
  if (seconds >= 86400) { days += 1; seconds -= 86400 }
  const d = new Date(Date.UTC(1899, 11, 30) + days * 86_400_000)
  return { day: dayString(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()), minute: Math.floor(seconds / 60) }
}

/** mmol/L → mg/dL. 18.0182 (glucose molar mass / 10), rounded to a whole mg/dL like every meter shows. */
export const MMOL_TO_MGDL = 18.0182
export function mmolToMgdl(mmol: number): number {
  return Math.round(mmol * MMOL_TO_MGDL)
}
