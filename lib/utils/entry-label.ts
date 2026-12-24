/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * 🏷️ "Dec 23, 2:15 PM" — how an entry says WHICH entry it is, out loud.
 * Used in button names ("Edit pain entry, Dec 23, 2:15 PM") so a row of pencils and
 * trash cans isn't just "button, button, button" to somebody listening.
 */

/** Any tracker entry. They keep their day and time under a few different names. */
export interface EntryLike {
  date?: any
  entry_date?: any
  time?: any
  entry_time?: any
  timestamp?: any
  createdAt?: any
}

function dayOf(entry: EntryLike): Date | null {
  const day = entry.date ?? entry.entry_date
  if (typeof day === 'string' && /^\d{4}-\d{2}-\d{2}/.test(day)) return new Date(`${day.slice(0, 10)}T12:00:00`)
  const stamp = day ?? entry.timestamp ?? entry.createdAt
  const d = stamp ? new Date(stamp) : null
  return d && !Number.isNaN(d.getTime()) ? d : null
}

function timeOf(entry: EntryLike): string {
  const clock = String(entry.time ?? entry.entry_time ?? '').match(/^(\d{1,2}):(\d{2})/)
  const d = clock
    ? new Date(2000, 0, 1, Number(clock[1]), Number(clock[2]))
    : entry.timestamp ? new Date(entry.timestamp) : null
  if (!d || Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

/** "Dec 23, 2:15 PM". The year is only said when it isn't this year. Empty if undated. */
export function entryWhen(entry: EntryLike | undefined | null, now: Date = new Date()): string {
  if (!entry) return ''
  const day = dayOf(entry)
  if (!day) return ''
  const words = day.toLocaleDateString('en-US', {
    month: 'short', day: 'numeric',
    ...(day.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  })
  const time = timeOf(entry)
  return time ? `${words}, ${time}` : words
}

/** "pain entry, Dec 23, 2:15 PM" */
export function entryName(what: string, entry?: EntryLike | null, now?: Date): string {
  const when = entryWhen(entry, now)
  return when ? `${what}, ${when}` : what
}
