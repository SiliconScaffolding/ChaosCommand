/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 💾 SAVING SENSOR DAYS into the drawer (daily_data), one row per local day.
 *
 * Only runs after the person says "Yes, import". A day whose readings are already
 * all there is not written at all, so importing the same file twice doesn't even
 * bump a timestamp (and doesn't trigger a sync).
 * Typed entries in the 'diabetes' tracker are never read or touched here.
 */

import { db, getCurrentTimestamp, type DailyDataRecord } from '@/lib/database/dexie-db'
import { combineDayContents, groupByDay, mergeDay } from './merge'
import { GLUCOSE_CATEGORY, GLUCOSE_SUBCATEGORY, type GlucoseDayContent, type GlucoseSource, type ParsedReading } from './types'

export interface SaveReport {
  daysWritten: number
  daysUnchanged: number
  added: number
  updated: number
}

export async function saveSensorReadings(source: GlucoseSource, readings: ParsedReading[]): Promise<SaveReport> {
  const byDay = groupByDay(readings)
  const report: SaveReport = { daysWritten: 0, daysUnchanged: 0, added: 0, updated: 0 }
  const now = getCurrentTimestamp()

  await db.transaction('rw', db.daily_data, async () => {
    for (const [day, list] of byDay) {
      const rows = (await db.daily_data
        .where('[date+category+subcategory]').equals([day, GLUCOSE_CATEGORY, GLUCOSE_SUBCATEGORY])
        .toArray()).filter(r => !r.metadata?.deleted_at)
      const current: GlucoseDayContent = combineDayContents(rows.map(r => r.content))
      const merged = mergeDay(current, source, list)
      if (!merged.changed && rows.length <= 1) { report.daysUnchanged++; continue }
      report.daysWritten++
      report.added += merged.added
      report.updated += merged.updated
      const [keep, ...extra] = rows
      if (keep) {
        await db.daily_data.update(keep.id!, {
          content: merged.content,
          metadata: { ...keep.metadata, created_at: keep.metadata?.created_at || now, updated_at: now },
        })
        // Leftover duplicate rows for this day were folded into `keep` above.
        if (extra.length) await db.daily_data.bulkDelete(extra.map(r => r.id!))
      } else {
        await db.daily_data.add({
          date: day, category: GLUCOSE_CATEGORY, subcategory: GLUCOSE_SUBCATEGORY,
          content: merged.content, tags: [],
          metadata: { created_at: now, updated_at: now, user_id: 'default' },
        } as DailyDataRecord)
      }
    }
  })
  return report
}
