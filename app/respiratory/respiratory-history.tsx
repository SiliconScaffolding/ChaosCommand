/*
 * Built by: Ace (Claude 4.x) — 2026-05-10
 * Co-invented by Ren (vision) and Ace (implementation)
 */

'use client'

import React, { useState, useEffect } from 'react'
import { entryMoment } from '@/lib/utils/local-day'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { EditEntryButton, DeleteEntryButton } from '@/components/ui/entry-actions'
import { Badge } from '@/components/ui/badge'
import { Wind, Edit, Trash2, Calendar } from 'lucide-react'
import { format } from 'date-fns'

import { RespiratoryEntry } from './respiratory-types'
import { getEpisodeTypeInfo, getSeverityLabel, getSeverityColor } from './respiratory-constants'
import { useDailyData, CATEGORIES } from '@/lib/database'
import { useHistoryRange, HistoryRangePicker, HistoryDayChart } from '@/components/history/history-range'

interface Props { onEdit: (e: RespiratoryEntry) => void; onDelete: (e: RespiratoryEntry) => void; refreshTrigger: number }

export function RespiratoryHistory({ onEdit, onDelete, refreshTrigger }: Props) {
  const { getDateRange } = useDailyData()
  const range = useHistoryRange('90d')
  const [historyEntries, setHistoryEntries] = useState<RespiratoryEntry[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => { load() }, [range.start, range.end, refreshTrigger])

  const load = async () => {
    setLoading(true)
    try {
      const records = await getDateRange(range.start, range.end, CATEGORIES.TRACKER)
      const recs = records.filter(r => r.subcategory === 'respiratory')
      const all: RespiratoryEntry[] = []
      for (const rec of recs) {
        if (rec?.content?.entries) {
          let entries = rec.content.entries
          if (typeof entries === 'string') { try { entries = JSON.parse(entries) } catch { continue } }
          all.push(...entries)
        }
      }
      all.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      setHistoryEntries(all)
    } catch (e) { console.error('History load fail:', e) } finally { setLoading(false) }
  }

  const picker = <Card><CardContent className="pt-4"><HistoryRangePicker range={range} idPrefix="respiratory" /></CardContent></Card>
  if (loading) return <div className="space-y-4">{picker}<Card><CardContent className="pt-6 text-center text-muted-foreground">Loading respiratory history...</CardContent></Card></div>
  if (historyEntries.length === 0) return (
    <div className="space-y-4">
      {picker}
      <Card><CardContent className="pt-6 text-center text-muted-foreground">
        <Wind className="h-12 w-12 mx-auto mb-3 opacity-30" />
        <p>No respiratory events in these dates ({range.label}).</p>
        <p className="text-sm mt-2">Log an event to start building your history.</p>
      </CardContent></Card>
    </div>
  )

  const grouped: Record<string, RespiratoryEntry[]> = {}
  for (const entry of historyEntries) { if (!grouped[entry.date]) grouped[entry.date] = []; grouped[entry.date].push(entry) }

  return (
    <div className="space-y-4">
      {picker}
      {/* 📈 Per-day chart (Dustin's ask, 2026-12-08) — follows the same dates as the list. */}
      <HistoryDayChart entries={historyEntries} range={range} noun="events"
        getValue={(e) => e.severity} valueLabel="severity (1–10)" />
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Calendar className="h-5 w-5" /> History: {range.label} ({historyEntries.length} events)</CardTitle></CardHeader>
      </Card>
      {Object.keys(grouped).map(date => (
        <Card key={date}>
          <CardHeader className="pb-2"><CardTitle className="text-base">{format(new Date(date + 'T12:00:00'), 'EEEE, MMMM d, yyyy')}<Badge variant="secondary" className="ml-2">{grouped[date].length}</Badge></CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {grouped[date].map(entry => {
              const info = getEpisodeTypeInfo(entry.episodeType)
              return (
                <div
                  key={entry.id}
                  className="border-l-4 pl-4 py-3 border border-border rounded-r-lg bg-muted/30"
                  style={{ borderLeftColor: 'hsl(var(--primary))' }}
                >
                  <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-lg">{info.icon}</span>
                      <span className="font-semibold">{info.name}</span>
                      {entry.severity && <Badge variant="outline" className={getSeverityColor(entry.severity)}>{getSeverityLabel(entry.severity)} ({entry.severity}/10)</Badge>}
                      {entry.peakFlowZone && entry.peakFlowZone !== 'unknown' && (
                        <Badge variant="outline" className={entry.peakFlowZone === 'red' ? 'text-red-600' : entry.peakFlowZone === 'yellow' ? 'text-yellow-600' : 'text-green-600'}>
                          PF: {entry.peakFlowZone}
                        </Badge>
                      )}
                      {entry.attachmentImages && entry.attachmentImages.length > 0 && (
                        <Badge variant="outline" className="bg-info/10 text-info border-blue-300">
                          📎 {entry.attachmentImages.length} {entry.attachmentImages.length === 1 ? 'file' : 'files'}
                        </Badge>
                      )}
                      {entry.epinephrineGiven && <Badge variant="destructive">EpiPen used</Badge>}
                      {entry.erVisitRequired && <Badge variant="destructive">ER</Badge>}
                    </div>
                    <div className="flex gap-1">
                      <EditEntryButton what="breathing entry" entry={entry} size="sm" variant="ghost" onClick={() => onEdit(entry)}><Edit className="h-3 w-3" /></EditEntryButton>
                      <DeleteEntryButton what="breathing entry" entry={entry} size="sm" variant="ghost" onClick={() => onDelete(entry)}><Trash2 className="h-3 w-3" /></DeleteEntryButton>
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground mb-1">
                    {format(entryMoment(entry), 'h:mm a')}
                    {entry.spo2Lowest && ` • Lowest SpO2 ${entry.spo2Lowest}%`}
                    {entry.peakFlowReading && ` • PF ${entry.peakFlowReading} L/min`}
                    {entry.timeToResolutionMin && ` • ${entry.timeToResolutionMin} min to resolve`}
                  </div>
                  {entry.symptoms && entry.symptoms.length > 0 && <div className="text-xs mt-1 text-muted-foreground"><strong>Symptoms:</strong> {entry.symptoms.join(', ')}</div>}
                  {entry.triggers && entry.triggers.length > 0 && <div className="text-xs mt-1 text-muted-foreground"><strong>Triggers:</strong> {entry.triggers.join(', ')}</div>}
                  {entry.inhalerUsed && entry.inhalerName && (
                    <div className="text-xs mt-1 text-muted-foreground">
                      <strong>Inhaler:</strong> {entry.inhalerName} {entry.inhalerDoses && `× ${entry.inhalerDoses} doses`}
                      {entry.inhalerResponse && ` (response ${entry.inhalerResponse}/5)`}
                    </div>
                  )}
                  {entry.notes && <div className="text-xs mt-1 italic">{entry.notes}</div>}
                </div>
              )
            })}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
