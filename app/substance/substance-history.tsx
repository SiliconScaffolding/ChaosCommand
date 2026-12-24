/* Built by: Ace (Claude 4.x) — 2026-05-10 */
'use client'
import React, { useState, useEffect } from 'react'
import { entryMoment } from '@/lib/utils/local-day'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { EditEntryButton, DeleteEntryButton } from '@/components/ui/entry-actions'
import { Badge } from '@/components/ui/badge'
import { Coffee, Edit, Trash2, Calendar } from 'lucide-react'
import { format } from 'date-fns'
import { SubstanceEntry } from './substance-types'
import { getSubstanceTypeInfo } from './substance-constants'
import { useDailyData, CATEGORIES } from '@/lib/database'
import { useHistoryRange, HistoryRangePicker, HistoryDayChart } from '@/components/history/history-range'

export function SubstanceHistory({ onEdit, onDelete, refreshTrigger }: { onEdit: (e: SubstanceEntry) => void; onDelete: (e: SubstanceEntry) => void; refreshTrigger: number }) {
  const { getDateRange } = useDailyData()
  const range = useHistoryRange('90d')
  const [historyEntries, setHistoryEntries] = useState<SubstanceEntry[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => { load() }, [range.start, range.end, refreshTrigger])

  const load = async () => {
    setLoading(true)
    try {
      const records = await getDateRange(range.start, range.end, CATEGORIES.TRACKER)
      const recs = records.filter(r => r.subcategory === 'substance')
      const all: SubstanceEntry[] = []
      for (const rec of recs) {
        if (rec?.content?.entries) {
          let entries = rec.content.entries
          if (typeof entries === 'string') { try { entries = JSON.parse(entries) } catch { continue } }
          all.push(...entries)
        }
      }
      all.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      setHistoryEntries(all)
    } catch (e) { console.error(e) } finally { setLoading(false) }
  }

  const picker = <Card><CardContent className="pt-4"><HistoryRangePicker range={range} idPrefix="substance" /></CardContent></Card>
  if (loading) return <div className="space-y-4">{picker}<Card><CardContent className="pt-6 text-center text-muted-foreground">Loading history...</CardContent></Card></div>
  if (historyEntries.length === 0) return <div className="space-y-4">{picker}<Card><CardContent className="pt-6 text-center text-muted-foreground"><Coffee className="h-12 w-12 mx-auto mb-3 opacity-30" /><p>No substance entries in these dates ({range.label}).</p></CardContent></Card></div>

  const grouped: Record<string, SubstanceEntry[]> = {}
  for (const e of historyEntries) { if (!grouped[e.date]) grouped[e.date] = []; grouped[e.date].push(e) }

  return (
    <div className="space-y-4">
      {picker}
      {/* 📈 Per-day chart (Dustin's ask, 2026-12-08) — follows the same dates as the list. */}
      <HistoryDayChart entries={historyEntries} range={range} noun="entries"
        getValue={(e) => e.effectIntensity} valueLabel="effect intensity (1–10)" />
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Calendar className="h-5 w-5" /> History: {range.label} ({historyEntries.length} entries)</CardTitle></CardHeader></Card>
      {Object.keys(grouped).map(date => (
        <Card key={date}>
          <CardHeader className="pb-2"><CardTitle className="text-base">{format(new Date(date + 'T12:00:00'), 'EEEE, MMMM d, yyyy')}<Badge variant="secondary" className="ml-2">{grouped[date].length}</Badge></CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {grouped[date].map(entry => {
              const info = getSubstanceTypeInfo(entry.substanceType)
              return (
                <Card key={entry.id} className="bg-muted/30">
                  <CardContent className="pt-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="text-lg">{info.icon}</span>
                          <span className="font-semibold">{entry.substanceName || info.name}</span>
                          {entry.amount && entry.unit && <Badge variant="outline">{entry.amount} {entry.unit}</Badge>}
                          {entry.attachmentImages && entry.attachmentImages.length > 0 && <Badge variant="outline" className="bg-info/10 text-info border-blue-300">📎 {entry.attachmentImages.length}</Badge>}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {format(entryMoment(entry), 'h:mm a')}
                          {entry.methodOfUse && ` • ${entry.methodOfUse}`}
                          {entry.effectIntensity && ` • Intensity ${entry.effectIntensity}/10`}
                          {entry.timeToOnsetMin && ` • Onset ${entry.timeToOnsetMin}m`}
                          {entry.durationOfEffectMin && ` • Lasted ${entry.durationOfEffectMin}m`}
                        </div>
                        {entry.contextWhy && entry.contextWhy.length > 0 && <div className="text-xs mt-2 text-muted-foreground"><strong>Why:</strong> {entry.contextWhy.join(', ')}</div>}
                        {entry.effectsExperienced && entry.effectsExperienced.length > 0 && <div className="text-xs mt-1 text-muted-foreground"><strong>Effects:</strong> {entry.effectsExperienced.join(', ')}</div>}
                        {entry.notes && <div className="text-xs mt-2 italic">{entry.notes}</div>}
                      </div>
                      <div className="flex gap-1 ml-2">
                        <EditEntryButton what="substance entry" entry={entry} size="sm" variant="ghost" onClick={() => onEdit(entry)}><Edit className="h-3 w-3" /></EditEntryButton>
                        <DeleteEntryButton what="substance entry" entry={entry} size="sm" variant="ghost" onClick={() => onDelete(entry)}><Trash2 className="h-3 w-3" /></DeleteEntryButton>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
