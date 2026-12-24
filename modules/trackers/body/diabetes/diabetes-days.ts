/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * 🩸 READING AND SAVING GLUCOSE DAYS, safely.
 *
 * Two things went wrong in the older code, and real entries out there still have
 * the marks of both:
 *   1. Every save ADDED a new row for the day, and loading only ever read the
 *      oldest row. So the second glucose reading of a day saved fine, then was gone
 *      when you came back. (It was never deleted, just never read.)
 *   2. In US time zones the row was filed under the day before the one picked. The
 *      entry itself still knows its real day (entry_date).
 *
 * So: we read every row, keep each entry once (its newest copy), and trust the
 * entry's own day. Reading changes nothing. Saving writes the whole set first and
 * only then clears the leftover copies, so nothing can fall in between.
 */

import { db, CATEGORIES, getCurrentTimestamp, type DailyDataRecord } from '@/lib/database/dexie-db'
import { entriesInRows, isDayString, shiftDay, type DiabetesRow } from './diabetes-merge'
import type { DiabetesEntry } from './diabetes-types'

const SUBCATEGORY = 'diabetes'

async function rowsBetween(start: string, end: string): Promise<DiabetesRow[]> {
  const rows = await db.daily_data.where('date').between(start, end, true, true).toArray()
  return rows.filter(r => r.category === CATEGORIES.HEALTH && r.subcategory === SUBCATEGORY) as DiabetesRow[]
}

/** Every entry whose own day falls in start..end (inclusive). */
export async function loadDiabetesRange(start: string, end: string): Promise<DiabetesEntry[]> {
  // One day of slack each side, because of problem 2 above.
  const rows = await rowsBetween(shiftDay(start, -1), shiftDay(end, 1))
  return entriesInRows(rows).filter(e => e.day >= start && e.day <= end).map(e => e.entry)
}

/** Write the full set for one stored day, then clear leftover copies of that day. */
async function writeStoredDay(key: string, rows: DiabetesRow[], entries: DiabetesEntry[]): Promise<void> {
  const now = getCurrentTimestamp()
  const [keep, ...extra] = rows
  if (entries.length === 0) {
    await db.daily_data.bulkDelete(rows.map(r => r.id!))
    return
  }
  if (keep) {
    await db.daily_data.update(keep.id!, {
      content: entries,
      metadata: {
        ...keep.metadata,
        created_at: keep.metadata?.created_at || now,
        updated_at: now,
        deleted_at: undefined,
      },
    })
    if (extra.length) await db.daily_data.bulkDelete(extra.map(r => r.id!))
  } else {
    await db.daily_data.add({
      date: key, category: CATEGORIES.HEALTH, subcategory: SUBCATEGORY,
      content: entries, tags: [],
      metadata: { created_at: now, updated_at: now, user_id: 'default' },
    } as DailyDataRecord)
  }
}

/** Find which stored day(s) an entry sits in. Edits stay where the entry already lives. */
async function storedDaysHolding(id: string, day: string): Promise<string[]> {
  const rows = await rowsBetween(shiftDay(day, -1), shiftDay(day, 1))
  return [...new Set(rows.filter(r => entriesInRows([r]).some(e => e.entry.id === id)).map(r => r.date))]
}

export async function saveDiabetesEntry(entry: DiabetesEntry): Promise<void> {
  const day = isDayString(entry.entry_date) ? entry.entry_date : shiftDay('', 0)
  const homes = await storedDaysHolding(entry.id, day)
  for (const key of homes.length ? homes : [day]) {
    const rows = await rowsBetween(key, key)
    const current = entriesInRows(rows).map(e => e.entry)
    const next = current.some(e => e.id === entry.id)
      ? current.map(e => (e.id === entry.id ? entry : e))
      : [...current, entry]
    await writeStoredDay(key, rows, next)
  }
}

export async function deleteDiabetesEntry(id: string, day: string): Promise<void> {
  for (const key of await storedDaysHolding(id, day)) {
    const rows = await rowsBetween(key, key)
    const next = entriesInRows(rows).map(e => e.entry).filter(e => e.id !== id)
    await writeStoredDay(key, rows, next)
  }
}
