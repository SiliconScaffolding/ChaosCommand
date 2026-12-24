/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * 🩸 The thinking part of diabetes-days.ts, with no database in it, so it can be tested.
 */

import { formatDateForStorage } from '../../../../lib/utils/local-day'
import type { DiabetesEntry } from './diabetes-types'

export interface DiabetesRow {
  id?: number
  date: string
  content: any
  category?: string
  subcategory?: string
  metadata?: { created_at?: string; updated_at?: string; deleted_at?: string; user_id?: string; version?: number }
}

export const isDayString = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)

/** "2026-12-23" plus or minus some days. Anything that isn't a day means today. */
export function shiftDay(day: string, by: number): string {
  const d = isDayString(day) ? new Date(`${day}T12:00:00`) : new Date()
  d.setDate(d.getDate() + by)
  return formatDateForStorage(d)
}

function contentToList(content: any): any[] {
  let c = content
  if (typeof c === 'string') { try { c = JSON.parse(c) } catch { return [] } }
  if (Array.isArray(c)) return c.filter(Boolean)
  if (c && Array.isArray(c.entries)) return c.entries.filter(Boolean)
  return c && typeof c === 'object' ? [c] : []
}

/** Every entry in these rows, once each. If copies differ, the newest row's copy wins. */
export function entriesInRows(rows: DiabetesRow[]): { entry: DiabetesEntry; day: string }[] {
  const oldestFirst = rows
    .filter(r => !r.metadata?.deleted_at)
    .sort((a, b) =>
      String(a.metadata?.updated_at || '').localeCompare(String(b.metadata?.updated_at || '')) ||
      (a.id ?? 0) - (b.id ?? 0))
  const seen = new Map<string, { entry: DiabetesEntry; day: string }>()
  for (const row of oldestFirst) {
    contentToList(row.content).forEach((raw, i) => {
      // Very old entries may have no id; give them a steady one so they still show.
      const id = raw.id ?? `row-${row.id ?? row.date}-${i}`
      const entry = { ...raw, id } as DiabetesEntry
      seen.set(String(id), { entry, day: isDayString(entry.entry_date) ? entry.entry_date : row.date })
    })
  }
  return [...seen.values()]
}
