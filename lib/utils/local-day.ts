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
