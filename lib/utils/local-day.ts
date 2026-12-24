/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * 📅 "WHAT DAY IS IT?" — for the person, not for London.
 *
 * new Date().toISOString() gives the day in UTC. At 9 pm in New York that is
 * already TOMORROW, so evening entries used to be filed a day ahead and vanished
 * from History until morning. Whenever the app means the person's own "today",
 * it uses formatDateForStorage(new Date()) from here.
 *
 * Kept free of other imports so anything can use it, tests and parsers included.
 */

/**
 * Format date for consistent storage (timezone-safe)
 * Uses local timezone instead of UTC to prevent date shifts
 */
export function formatDateForStorage(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}` // '2025-06-16'
}

/**
 * 🗓️ Turn a stored day back into a Date without losing a day.
 *
 * new Date("2026-12-30") means midnight in LONDON, which in New York is still the evening
 * of the 29th. So refills, timeline events, birthdays and the doctor handout all showed one
 * day early, anywhere west of London. Noon where the person is can't slip either way.
 * Anything that already carries a time is left alone.
 */
export function storedDay(day: string): Date {
  return new Date(/^\d{4}-\d{2}-\d{2}$/.test(day) ? `${day}T12:00:00` : day)
}

/** Whole calendar days from today: 0 = today, 1 = tomorrow, -1 = yesterday, NaN = not a date. */
export function daysFromToday(day: string, now: Date = new Date()): number {
  const d = storedDay(day)
  const a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  return Math.round((a - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000)
}

/**
 * 🛟 Where a history that "ends today" really stops looking.
 *
 * Entries saved in the evening by older versions are still filed under tomorrow.
 * We don't rewrite anybody's records, so instead a history that ends today looks
 * one day further and finds them. Only for real ranges: asking for one single day
 * ("what did I log today?") still means exactly that day.
 */
export function historyEndDay(start: string, end: string, now: Date = new Date()): string {
  if (start >= end || end !== formatDateForStorage(now)) return end
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12)
  return formatDateForStorage(tomorrow)
}

/**
 * 🌙 Was this really LAST NIGHT's entry, filed a day ahead by an older version?
 *
 * Custom trackers keep one entry per day, so saving "today" replaces what's already under
 * today. If what's there is a misfiled evening entry, that would quietly erase last night.
 * Every entry carries the moment it was saved, so we can tell: this returns the day it
 * belongs to, or null when it's already in the right place (or we can't be sure).
 *
 * Only ever ONE day off. Anything further is a person filling in a past day on purpose.
 */
export function reallyBelongsTo(filedUnder: string, savedAt: unknown): string | null {
  if (typeof savedAt !== 'string') return null
  const saved = new Date(savedAt)
  if (Number.isNaN(saved.getTime())) return null
  const nextDay = new Date(saved.getFullYear(), saved.getMonth(), saved.getDate() + 1, 12)
  return formatDateForStorage(nextDay) === filedUnder ? formatDateForStorage(saved) : null
}

/**
 * 🕛 When did this entry happen, as a Date that is always safe to format?
 *
 * Some older entries have no time saved. Asking a date library to format "nothing" throws, and that
 * took down the whole list (or the whole page) for one old entry. So: the saved moment if there is
 * one, else noon on the entry's day, else today at noon.
 */
export function entryMoment(e: { timestamp?: string | null; date?: string | null } | null | undefined): Date {
  for (const v of [e?.timestamp, e?.date]) {
    if (!v) continue
    const d = storedDay(String(v))
    if (!Number.isNaN(d.getTime())) return d
  }
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12)
}
