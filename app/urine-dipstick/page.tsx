/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 🧪 URINE DIPSTICK TRACKER — Ren, 2026-12-10: "let's add that as a tracker!"
 *
 * Lives next to Potty Talk (the bathroom tracker) in Body → Gut & Digestive, and is
 * built the same way: entries list per day under category 'tracker', subcategory
 * 'urine-dipstick', so AI Access can read it and add to it like any other tracker.
 *
 * Tabs: Log (today's strips) · History (every strip, filterable) · Analytics (how
 * often each pad read something other than negative, and the SG pattern).
 */

'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { getPref } from '@/lib/prefs'
import AppCanvas from '@/components/app-canvas'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, ArrowLeft, BarChart3, History, Edit, Trash2, FlaskConical, ExternalLink } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { MCP_DATA_CHANGED_EVENT } from '@/lib/mcp-bridge'
import Link from 'next/link'
import { format, differenceInDays, parseISO } from 'date-fns'
import { useDailyData, CATEGORIES, formatDateForStorage } from '@/lib/database'
import { celebrate } from '@/lib/particle-physics-engine'
import { useUser } from '@/lib/contexts/user-context'
import { isCelebrationEnabled } from '@/lib/celebration-prefs'

import { DipstickEntry } from './dipstick-types'
import {
  DIPSTICK_PARAMS, DIPSTICK_GOBLINISMS, blockLabel, padStatus, notNegativePads, padsRead, sgConcentration,
} from './dipstick-constants'
import { DipstickModal } from './dipstick-modal'

const SUBCATEGORY = 'urine-dipstick'

type TimeWindow = '7' | '30' | '90' | '180' | '365' | 'all'
const TIME_WINDOWS: { value: TimeWindow; label: string }[] = [
  { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' }, { value: '180', label: 'Last 6 months' },
  { value: '365', label: 'Last year' }, { value: 'all', label: 'All time' },
]

/** One strip as a row of small badges: only the pads that were read. Not-negative pads get the warning colour. */
function PadBadges({ entry }: { entry: DipstickEntry }) {
  const read = DIPSTICK_PARAMS.filter(p => padStatus(p, entry[p.id]) !== 'blank')
  if (read.length === 0) return <Badge variant="outline" className="text-muted-foreground">no pads read</Badge>
  return (
    <>
      {read.map(p => {
        const status = padStatus(p, entry[p.id])
        const cls = status === 'not-negative'
          ? 'bg-warning/10 text-warning border-warning/30'
          : status === 'unrecognised' ? 'border-dashed' : 'text-muted-foreground'
        return (
          <Badge key={p.id} variant="outline" className={cls} title={p.name}>
            {p.short} {blockLabel(p, entry[p.id])}
            {p.id === 'specificGravity' && sgConcentration(entry.specificGravity) ? ` · ${sgConcentration(entry.specificGravity)}` : ''}
          </Badge>
        )
      })}
    </>
  )
}

export default function UrineDipstickPage() {
  const { saveData, getDateRange, isLoading } = useDailyData()
  const { userPin } = useUser()
  const { toast } = useToast()

  const [entries, setEntries] = useState<DipstickEntry[]>([])
  const [activeTab, setActiveTab] = useState<'add' | 'history' | 'analytics'>('add')
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState<DipstickEntry | null>(null)
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('90')

  useEffect(() => { loadEntries() }, [refreshTrigger])
  // 🔌 An AI added or edited something through AI Access: reload, so a save here
  // can't write the old in-memory list back over the AI's change.
  useEffect(() => {
    const onAiWrite = () => setRefreshTrigger(t => t + 1)
    window.addEventListener(MCP_DATA_CHANGED_EVENT, onAiWrite)
    return () => window.removeEventListener(MCP_DATA_CHANGED_EVENT, onAiWrite)
  }, [])

  const loadEntries = async () => {
    try {
      const today = formatDateForStorage(new Date())
      const allRecords = await getDateRange('2000-01-01', today, CATEGORIES.TRACKER)
      const all: DipstickEntry[] = []
      for (const data of allRecords.filter(r => r.subcategory === SUBCATEGORY)) {
        let parsed = data?.content?.entries
        if (typeof parsed === 'string') { try { parsed = JSON.parse(parsed) } catch { parsed = [] } }
        if (!Array.isArray(parsed)) continue
        for (const e of parsed) {
          if (e && typeof e === 'object') all.push({ ...e, date: e.date || data.date })
        }
      }
      setEntries(all)
    } catch (err) {
      console.error('Dipstick load fail:', err)
      toast({ title: 'Loading Error', variant: 'destructive' })
    }
  }

  const saveDay = (date: string, list: DipstickEntry[], tags: string[] = []) =>
    saveData(date, CATEGORIES.TRACKER, SUBCATEGORY, { entries: list }, tags)

  const handleSaveEntry = async (data: Omit<DipstickEntry, 'id'>) => {
    try {
      const newEntry: DipstickEntry = { id: `${SUBCATEGORY}-${Date.now()}`, ...data, date: data.date || formatDateForStorage(new Date()) }
      await saveDay(newEntry.date, [...entries.filter(e => e.date === newEntry.date), newEntry], newEntry.tags || [])
      const confettiLevel = getPref('chaos-confetti-level') || 'medium'
      if (confettiLevel !== 'none' && isCelebrationEnabled(SUBCATEGORY, userPin ?? '')) celebrate()
      toast({ title: '🧪 Strip logged', description: DIPSTICK_GOBLINISMS[Math.floor(Date.now() / 1000) % DIPSTICK_GOBLINISMS.length] })
      setModalOpen(false); setEditingEntry(null)
      setRefreshTrigger(t => t + 1)
    } catch (err) { console.error(err); toast({ title: 'Save Error', variant: 'destructive' }) }
  }

  const handleUpdateEntry = async (data: Omit<DipstickEntry, 'id'>) => {
    if (!editingEntry) return
    try {
      // Pads the person cleared must really disappear, so start from the entry minus its pads.
      const base: DipstickEntry = { ...editingEntry }
      for (const p of DIPSTICK_PARAMS) delete base[p.id]
      const updated: DipstickEntry = { ...base, ...data, id: editingEntry.id }
      const oldDate = editingEntry.date
      if (oldDate !== updated.date) {
        await saveDay(oldDate, entries.filter(e => e.date === oldDate && e.id !== editingEntry.id))
        await saveDay(updated.date, [...entries.filter(e => e.date === updated.date), updated], updated.tags || [])
      } else {
        await saveDay(oldDate, entries.filter(e => e.date === oldDate).map(e => e.id === editingEntry.id ? updated : e), updated.tags || [])
      }
      toast({ title: 'Updated' })
      setModalOpen(false); setEditingEntry(null)
      setRefreshTrigger(t => t + 1)
    } catch (err) { console.error(err); toast({ title: 'Update Error', variant: 'destructive' }) }
  }

  const handleDeleteEntry = async (entry: DipstickEntry) => {
    try {
      await saveDay(entry.date, entries.filter(e => e.date === entry.date && e.id !== entry.id))
      toast({ title: 'Deleted' })
      setRefreshTrigger(t => t + 1)
    } catch (err) { console.error(err); toast({ title: 'Delete Error', variant: 'destructive' }) }
  }

  const openNew = () => { setEditingEntry(null); setModalOpen(true) }
  const openEdit = (entry: DipstickEntry) => { setEditingEntry(entry); setModalOpen(true) }

  const filtered = useMemo(() => {
    let result = [...entries]
    if (timeWindow !== 'all') {
      const days = parseInt(timeWindow)
      const now = new Date()
      result = result.filter(e => { try { return differenceInDays(now, parseISO(e.date)) <= days } catch { return false } })
    }
    result.sort((a, b) => (b.timestamp || `${b.date}T${b.time || ''}`).localeCompare(a.timestamp || `${a.date}T${a.time || ''}`))
    return result
  }, [entries, timeWindow])

  // 📊 Per pad: how many strips READ it, and how many of those were something other than negative.
  // A pad nobody read isn't counted as negative: it's left out, and the count says so.
  const padStats = useMemo(() => DIPSTICK_PARAMS.map(p => {
    const read = filtered.filter(e => padStatus(p, e[p.id]) !== 'blank')
    const notNeg = read.filter(e => padStatus(p, e[p.id]) === 'not-negative').length
    const latest = read[0] // filtered is newest-first
    return { param: p, read: read.length, notNeg, notRead: filtered.length - read.length, latest: latest ? blockLabel(p, latest[p.id]) : '' }
  }), [filtered])

  const sgCounts = useMemo(() => {
    const c = { 'very dilute': 0, 'mid-range': 0, concentrated: 0 } as Record<string, number>
    filtered.forEach(e => { const w = sgConcentration(e.specificGravity); if (w) c[w] += 1 })
    return c
  }, [filtered])

  if (isLoading) {
    return (
      <AppCanvas currentPage="urine-dipstick">
        <div className="container mx-auto p-4">
          <Card><CardContent className="p-6 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p>Loading...</p>
          </CardContent></Card>
        </div>
      </AppCanvas>
    )
  }

  const todayStr = formatDateForStorage(new Date())
  const todaysEntries = entries.filter(e => e.date === todayStr)

  const entryCard = (entry: DipstickEntry, showDate: boolean) => {
    const flagged = notNegativePads(entry as unknown as Record<string, unknown>)
    return (
      <div key={entry.id} className="border-l-4 pl-4 py-3 border border-border rounded-r-lg" style={{ borderLeftColor: flagged.length ? 'hsl(var(--warning))' : 'hsl(var(--border))' }}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 space-y-2">
            <div className="text-sm text-muted-foreground">
              {showDate && <>{format(parseISO(entry.date), 'EEEE, MMMM d, yyyy')} • </>}
              {entry.time} · {padsRead(entry as unknown as Record<string, unknown>)} of 10 pads read
              {flagged.length > 0 && <> · <span className="text-warning">{flagged.length} not negative</span></>}
              {entry.source === 'ai-mcp' && <> · 🤖 added by AI</>}
            </div>
            <div className="flex flex-wrap gap-1.5"><PadBadges entry={entry} /></div>
            {entry.hydrationNote && <div className="text-sm"><span className="font-medium">💧 Hydration:</span> {entry.hydrationNote}</div>}
            {entry.notes && <div className="text-sm"><span className="font-medium">Notes:</span> {entry.notes}</div>}
            {entry.photos && entry.photos.length > 0 && <div className="text-xs text-muted-foreground">📸 {entry.photos.length} photo{entry.photos.length !== 1 ? 's' : ''} (open Edit to view)</div>}
          </div>
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" onClick={() => openEdit(entry)} aria-label="Edit this strip"><Edit className="h-4 w-4" /></Button>
            <Button variant="ghost" size="sm" onClick={() => handleDeleteEntry(entry)} aria-label="Delete this strip"><Trash2 className="h-4 w-4" /></Button>
          </div>
        </div>
      </div>
    )
  }

  const windowSelect = (
    <Select value={timeWindow} onValueChange={(v) => setTimeWindow(v as TimeWindow)}>
      <SelectTrigger className="max-w-xs" aria-label="Time window"><SelectValue /></SelectTrigger>
      <SelectContent>{TIME_WINDOWS.map(w => <SelectItem key={w.value} value={w.value}>{w.label}</SelectItem>)}</SelectContent>
    </Select>
  )

  return (
    <AppCanvas currentPage="urine-dipstick">
      <div className="max-w-4xl mx-auto space-y-6 pt-6">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold text-foreground flex items-center justify-center gap-2">
            <FlaskConical className="h-8 w-8 text-amber-600" />
            <span>🧪 Urine Dipstick</span>
          </h1>
          <p className="text-muted-foreground mt-1">Ten little pads, read against your bottle&apos;s chart, logged for you and your doctor</p>
        </div>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="add"><Plus className="h-4 w-4 mr-1" /> Log</TabsTrigger>
            <TabsTrigger value="history"><History className="h-4 w-4 mr-1" /> History</TabsTrigger>
            <TabsTrigger value="analytics"><BarChart3 className="h-4 w-4 mr-1" /> Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="add" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Read a strip</CardTitle>
                <CardDescription>
                  Dip, wait the time on the bottle, then tap the block that matches each pad. Read only some pads? That&apos;s fine: unread pads stay blank, never &quot;negative&quot;.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button onClick={openNew} className="w-full md:w-auto"><Plus className="h-4 w-4 mr-2" />Log a strip</Button>
              </CardContent>
            </Card>

            {todaysEntries.length > 0 && (
              <Card>
                <CardHeader><CardTitle className="text-lg">Today ({todaysEntries.length})</CardTitle></CardHeader>
                <CardContent className="space-y-3">{todaysEntries.map(e => entryCard(e, false))}</CardContent>
              </Card>
            )}

            <Card>
              <CardHeader><CardTitle className="text-lg">Related Trackers</CardTitle></CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {[
                    { href: '/bathroom', icon: '🚽', name: 'Potty Talk (bathroom)' },
                    { href: '/gu', icon: '💧', name: 'Genitourinary' },
                    { href: '/hydration', icon: '🥤', name: 'Hydration' },
                    { href: '/diabetes', icon: '💉', name: 'Diabetes (glucose & ketones)' },
                  ].map(t => (
                    <Button key={t.href} variant="ghost" className="justify-start" asChild>
                      <Link href={t.href}><span className="mr-2">{t.icon}</span><span className="font-medium">{t.name}</span><ExternalLink className="h-3 w-3 ml-auto" /></Link>
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="history" className="space-y-4">
            <Card><CardContent className="pt-4">{windowSelect}</CardContent></Card>
            <Card>
              <CardHeader><CardTitle>History ({filtered.length})</CardTitle></CardHeader>
              <CardContent>
                {filtered.length === 0
                  ? <p className="text-center text-muted-foreground py-6">No strips in this window yet.</p>
                  : <div className="space-y-3">{filtered.map(e => entryCard(e, true))}</div>}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics" className="space-y-4">
            <Card><CardContent className="pt-4">{windowSelect}</CardContent></Card>
            {filtered.length === 0 ? (
              <Card><CardContent className="p-6 text-center text-muted-foreground">No strips in this window yet.</CardContent></Card>
            ) : (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Each pad, across {filtered.length} strip{filtered.length !== 1 ? 's' : ''}</CardTitle>
                    <CardDescription>&quot;Not negative&quot; means any block above the bottom one. Pads that weren&apos;t read are left out, not counted as negative.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-muted-foreground">
                          <th className="py-1 font-medium">Pad</th>
                          <th className="py-1 font-medium">Read</th>
                          <th className="py-1 font-medium">Not negative</th>
                          <th className="py-1 font-medium">Latest</th>
                        </tr>
                      </thead>
                      <tbody>
                        {padStats.map(s => (
                          <tr key={s.param.id} className="border-t border-border">
                            <td className="py-1.5">{s.param.emoji} {s.param.name}</td>
                            <td className="py-1.5">{s.read}{s.notRead > 0 && <span className="text-muted-foreground"> ({s.notRead} not read)</span>}</td>
                            <td className="py-1.5">{s.param.normal === null ? <span className="text-muted-foreground">a reading, no negative</span> : s.read === 0 ? '—' : <span className={s.notNeg ? 'text-warning font-medium' : ''}>{s.notNeg} of {s.read}</span>}</td>
                            <td className="py-1.5">{s.latest || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
                {(sgCounts['very dilute'] + sgCounts['mid-range'] + sgCounts.concentrated) > 0 && (
                  <Card>
                    <CardHeader><CardTitle className="text-base">💧 Specific gravity</CardTitle></CardHeader>
                    <CardContent className="space-y-1 text-sm">
                      <div className="flex justify-between"><span>Very dilute (≤ 1.005)</span><Badge variant="secondary">{sgCounts['very dilute']}</Badge></div>
                      <div className="flex justify-between"><span>Mid-range (1.010–1.020)</span><Badge variant="secondary">{sgCounts['mid-range']}</Badge></div>
                      <div className="flex justify-between"><span>Concentrated (≥ 1.025)</span><Badge variant="secondary">{sgCounts.concentrated}</Badge></div>
                      <p className="text-xs text-muted-foreground pt-2">How concentrated the urine was, not a verdict on your hydration. Your hydration notes sit next to each strip in History.</p>
                    </CardContent>
                  </Card>
                )}
              </>
            )}
          </TabsContent>
        </Tabs>

        <DipstickModal
          isOpen={modalOpen}
          onClose={() => { setModalOpen(false); setEditingEntry(null) }}
          onSave={editingEntry ? handleUpdateEntry : handleSaveEntry}
          editingEntry={editingEntry}
        />

        <div className="flex justify-center pt-4">
          <Button variant="outline" asChild>
            <Link href="/body"><ArrowLeft className="h-4 w-4 mr-2" />Back to Body</Link>
          </Button>
        </div>
      </div>
    </AppCanvas>
  )
}
