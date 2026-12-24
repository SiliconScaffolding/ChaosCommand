'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { useHistoryRange, HistoryRangePicker, HistoryDayChart, entryDay } from '@/components/history/history-range'
import { useSearchParams, useRouter } from 'next/navigation';
import AppCanvas from '@/components/app-canvas'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ToggleChip } from '@/components/ui/pressable'
import { Button } from '@/components/ui/button'
import { EditEntryButton, DeleteEntryButton } from '@/components/ui/entry-actions'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Slider } from '@/components/ui/slider'
import { SeverityInput } from '@/components/ui/severity-input'
import { severityMaxFor } from '@/lib/services/forge-field-types'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ArrowLeft, Save, CheckCircle, History, BarChart3, Pencil, Trash2 } from 'lucide-react'
import { useDailyData, formatDateForStorage } from '@/lib/database'
import { reallyBelongsTo } from '@/lib/utils/local-day'
import { confirmAsync } from '@/components/ui/confirm-host'
import { useToast } from '@/hooks/use-toast'
import type { TrackerField, CustomTracker } from '@/components/forge/tracker-builder'
import CustomTrackerAnalytics from '@/components/forge/custom-tracker-analytics'

interface HistoryEntry {
  date: string
  subcategory: string
  content: {
    trackerId: string
    trackerName: string
    values: Record<string, any>
    savedAt: string
  }
}

export default function CustomTrackerPage() {
  const router = useRouter();
  const searchParams = useSearchParams()
  const trackerId = searchParams.get('id')
  const [tracker, setTracker] = useState<CustomTracker | null>(null)
  const [values, setValues] = useState<Record<string, any>>({})
  const [saved, setSaved] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('track')
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([])
  // 📅 History tab date range (Dustin's ask, 2026-12-08); list + chart follow it.
  const historyRange = useHistoryRange('30d')
  const rangedHistory = useMemo(
    () => historyEntries.filter(e => historyRange.inRange(entryDay(e))),
    [historyEntries, historyRange.start, historyRange.end] // eslint-disable-line react-hooks/exhaustive-deps
  )
  const [historyLoading, setHistoryLoading] = useState(false)
  const [editingDate, setEditingDate] = useState<string | null>(null)
  const { getCategoryData, getAllCategoryData, saveData, getDateRange, deleteData, getSpecificData } = useDailyData()
  const { toast } = useToast()

  useEffect(() => {
    loadTracker()
  }, [trackerId])

  // Load history whenever tab changes to history/analytics or refreshTrigger changes
  useEffect(() => {
    if (tracker && (activeTab === 'history' || activeTab === 'analytics')) {
      loadHistory()
    }
  }, [tracker, activeTab, refreshTrigger])

  const loadTracker = async () => {
    if (!trackerId) { setIsLoading(false); return }
    try {
      // Tracker DEFINITIONS are user-level config — one record total —
      // and are NOT date-stamped data. Searching only "today" was a bug:
      // toISOString() returns UTC, so a tracker created at 6pm EST May 2
      // saves at 2026-05-02 UTC, but viewing at 11pm EST May 2 looks
      // for 2026-05-03 UTC and finds nothing. Use the all-categories
      // helper so we find the record regardless of which date its
      // compound-key bucket landed in. If multiple exist, take the most
      // recent (last-write-wins per the storage timestamp).
      const today = formatDateForStorage(new Date())
      const allRecords = await getAllCategoryData('user')
      const customRecords = (allRecords || []).filter(
        (r: any) => r.subcategory === 'custom-trackers'
      )
      const customTrackerRecord = customRecords.length > 0
        ? customRecords.sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)))[0]
        : null

      if (customTrackerRecord?.content?.trackers) {
        const found = customTrackerRecord.content.trackers.find(
          (t: CustomTracker) => t.id === trackerId
        )
        if (found) {
          setTracker(found)
          // Load any existing data for today
          const dataRecords = await getCategoryData(today, found.category || 'custom')
          const existingData = dataRecords.find(r => r.subcategory === `custom-${trackerId}`)
          if (existingData?.content?.values) {
            setValues(existingData.content.values)
          }
        }
      }
    } catch (error) {
      console.error('Error loading custom tracker:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const loadHistory = async () => {
    if (!tracker || !trackerId) return
    setHistoryLoading(true)
    try {
      const today = formatDateForStorage(new Date())
      const allRecords = await getDateRange('2000-01-01', today, tracker.category || 'custom')
      const filtered = allRecords
        .filter(r => r.subcategory?.startsWith(`custom-${trackerId}`))
        .sort((a, b) => b.date.localeCompare(a.date))
      setHistoryEntries(filtered as HistoryEntry[])
    } catch (error) {
      console.error('Error loading history:', error)
    } finally {
      setHistoryLoading(false)
    }
  }

  const handleSave = async () => {
    if (!tracker) return
    try {
      const date = editingDate || formatDateForStorage(new Date())
      if (!editingDate) {
        // 🌙 Older versions filed evening entries under the next day. If one is sitting where today's
        // goes, move it back to the night it belongs to first, so saving today can't erase it.
        const category = tracker.category || 'custom'
        const there = await getSpecificData(date, category, `custom-${tracker.id}`)
        const itsDay = there?.content && reallyBelongsTo(date, there.content.savedAt)
        if (there && itsDay) {
          const alsoThere = await getSpecificData(itsDay, category, `custom-${tracker.id}`)
          if (!alsoThere?.content) {
            await saveData(itsDay, category, `custom-${tracker.id}`, there.content, there.tags)
          } else if (!(await confirmAsync({
            title: 'Replace last night\'s entry?',
            description: `An entry you saved last night is filed under today, and ${itsDay} already has one of its own. Saving now replaces last night's.`,
            confirmText: 'Replace it',
          }))) return
        }
      }
      const cleanedValues: Record<string, any> = {}
      const numericIds = new Set(
        tracker.fields
          .filter(f => ['number', 'percentage', 'scale', 'severity', 'duration'].includes(f.type))
          .map(f => f.id)
      )
      for (const [k, v] of Object.entries(values)) {
        if (numericIds.has(k) && (v === '' || v === null || v === undefined)) continue
        cleanedValues[k] = v
      }
      await saveData(
        date,
        tracker.category || 'custom',
        `custom-${tracker.id}`,
        { trackerId: tracker.id, trackerName: tracker.name, values: cleanedValues, savedAt: new Date().toISOString() },
        [`custom-tracker`, tracker.name.toLowerCase()]
      )
      setSaved(true)
      setEditingDate(null)
      setRefreshTrigger(prev => prev + 1)
      toast({ title: "Saved!", description: `${tracker.name} data saved for ${date}.` })
      setTimeout(() => setSaved(false), 2000)
    } catch (error) {
      console.error('Error saving tracker data:', error)
      toast({ title: "Error", description: "Failed to save tracker data.", variant: "destructive" })
    }
  }

  const handleEdit = (entry: HistoryEntry) => {
    setValues(entry.content.values || {})
    setEditingDate(entry.date)
    setActiveTab('track')
  }

  const handleDelete = async (entry: HistoryEntry) => {
    if (!tracker) return
    try {
      await deleteData(entry.date, tracker.category || 'custom', entry.subcategory)
      setRefreshTrigger(prev => prev + 1)
      toast({ title: "Deleted", description: `Entry for ${entry.date} removed.` })
    } catch (error) {
      console.error('Error deleting entry:', error)
      toast({ title: "Error", description: "Failed to delete entry.", variant: "destructive" })
    }
  }

  const updateValue = (fieldId: string, value: any) => {
    setValues(prev => ({ ...prev, [fieldId]: value }))
  }

  // 👆 Severity answers can be "not reported", which must be stored as NO KEY
  // at all — not as 0, not as undefined-that-sometimes-survives. Same shape
  // the other trackers use: missing = not answered, so nothing downstream
  // mistakes an untouched field for a real answer.
  const updateSeverity = (fieldId: string, value: number | undefined) => {
    setValues(prev => {
      const next = { ...prev }
      if (value === undefined) delete next[fieldId]
      else next[fieldId] = value
      return next
    })
  }

  const renderField = (field: TrackerField) => {
    switch (field.type) {
      // 👆 TAP SEVERITY (CHA-463): ten big buttons, no drag. Starts blank.
      // Tap a number to pick it, tap it again (or "Clear") to un-pick it,
      // "Didn't bother me" records an explicit 0. Keyboard: arrows, Home/End,
      // Backspace clears. All of that lives in SeverityInput, shared with
      // the 21 built-in trackers, so custom trackers get the same ramp.
      case 'severity':
        return (
          <div key={field.id} className="space-y-2">
            <Label className="font-medium">{field.name} {field.required && <span className="text-red-500">*</span>}</Label>
            {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}
            <SeverityInput
              value={typeof values[field.id] === 'number' ? values[field.id] : undefined}
              onChange={(v) => updateSeverity(field.id, v)}
              max={severityMaxFor(field)}
              voiceSlot={`${tracker?.id ?? 'custom'}:${field.id}`}
              aria-label={field.name}
            />
          </div>
        )

      // 🎚️ Legacy drag slider — deliberately unchanged (CHA-463 adds, never rewrites).
      case 'scale':
        return (
          <div key={field.id} className="space-y-2">
            <Label className="font-medium">{field.name} {field.required && <span className="text-red-500">*</span>}</Label>
            {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground">{field.min ?? 0}</span>
              <Slider
                aria-label={field.name}
                value={[values[field.id] ?? field.min ?? 0]}
                onValueChange={([v]) => updateValue(field.id, v)}
                min={field.min ?? 0}
                max={field.max ?? 10}
                step={1}
                className="flex-1"
              />
              <span className="text-sm font-bold text-primary min-w-[2ch] text-center">
                {values[field.id] ?? field.min ?? 0}
              </span>
              <span className="text-sm text-muted-foreground">{field.max ?? 10}</span>
            </div>
          </div>
        )

      case 'dropdown':
        return (
          <div key={field.id} className="space-y-2">
            <Label className="font-medium">{field.name} {field.required && <span className="text-red-500">*</span>}</Label>
            {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}
            <Select value={values[field.id] || ''} onValueChange={(v) => updateValue(field.id, v)}>
              <SelectTrigger aria-label={field.name}>
                <SelectValue placeholder={`Select ${field.name}...`} />
              </SelectTrigger>
              <SelectContent>
                {(field.options || []).map((opt) => (
                  <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )

      case 'checkbox':
        return (
          <div key={field.id} className="flex items-center gap-3 py-2">
            <Checkbox aria-label={field.name}
              checked={!!values[field.id]}
              onCheckedChange={(checked) => updateValue(field.id, checked)}
            />
            <div>
              <Label className="font-medium cursor-pointer">{field.name}</Label>
              {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}
            </div>
          </div>
        )

      case 'multiselect':
        return (
          <div key={field.id} className="space-y-2">
            <Label className="font-medium">{field.name} {field.required && <span className="text-red-500">*</span>}</Label>
            {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}
            <div className="flex flex-wrap gap-2">
              {(field.options || []).map((opt) => {
                const selected = (values[field.id] || []).includes(opt)
                return (
                  <ToggleChip
                    key={opt}
                    pressed={selected}
                    className="cursor-pointer"
                    onClick={() => {
                      const current = values[field.id] || []
                      updateValue(field.id, selected ? current.filter((v: string) => v !== opt) : [...current, opt])
                    }}
                  >
                    {opt}
                  </ToggleChip>
                )
              })}
            </div>
          </div>
        )

      case 'text':
        return (
          <div key={field.id} className="space-y-2">
            <Label className="font-medium">{field.name} {field.required && <span className="text-red-500">*</span>}</Label>
            {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}
            <Textarea aria-label={field.name}
              value={values[field.id] || ''}
              onChange={(e) => updateValue(field.id, e.target.value)}
              placeholder={`Enter ${field.name}...`}
            />
          </div>
        )

      case 'number':
        return (
          <div key={field.id} className="space-y-2">
            <Label className="font-medium">{field.name} {field.required && <span className="text-red-500">*</span>}</Label>
            {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}
            <Input aria-label={field.name}
              type="number"
              value={values[field.id] ?? ''}
              // Don't coerce a valid 0 to '' (|| drops zeros — clinically real values).
              // Store undefined when cleared so blank inputs never chart or average as 0.
              onChange={(e) => updateValue(field.id, e.target.value === '' ? undefined : parseFloat(e.target.value))}
              placeholder={`Enter ${field.name}...`}
              min={field.min}
              max={field.max}
            />
          </div>
        )

      case 'percentage':
        return (
          <div key={field.id} className="space-y-2">
            <Label className="font-medium">{field.name} {field.required && <span className="text-red-500">*</span>}</Label>
            {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}
            <div className="flex items-center gap-2">
              <Input aria-label={field.name}
                type="number"
                value={values[field.id] ?? ''}
                onChange={(e) => updateValue(field.id, e.target.value === '' ? undefined : parseFloat(e.target.value))}
                placeholder={`Enter ${field.name}...`}
                min={field.min ?? 0}
                max={field.max ?? 100}
                className="w-32"
              />
              <span className="text-muted-foreground">%</span>
            </div>
          </div>
        )

      case 'duration': {
        // Stored as total MINUTES (a number); entered as hours + minutes.
        const totalMin = typeof values[field.id] === 'number' ? values[field.id] : 0
        const hrs = Math.floor(totalMin / 60)
        const mins = totalMin % 60
        const setDuration = (h: number, m: number) => updateValue(field.id, Math.max(0, h) * 60 + Math.max(0, Math.min(59, m)))
        return (
          <div key={field.id} className="space-y-2">
            <Label className="font-medium">{field.name} {field.required && <span className="text-red-500">*</span>}</Label>
            {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}
            <div className="flex items-center gap-2">
              <Input
                type="number"
                aria-label={`${field.name} hours`}
                value={hrs || ''}
                onChange={(e) => setDuration(parseInt(e.target.value, 10) || 0, mins)}
                placeholder="0"
                min={0}
                className="w-20"
              />
              <span className="text-muted-foreground">h</span>
              <Input
                type="number"
                aria-label={`${field.name} minutes`}
                value={mins || ''}
                onChange={(e) => setDuration(hrs, parseInt(e.target.value, 10) || 0)}
                placeholder="0"
                min={0}
                max={59}
                className="w-20"
              />
              <span className="text-muted-foreground">m</span>
            </div>
          </div>
        )
      }

      case 'date':
        return (
          <div key={field.id} className="space-y-2">
            <Label className="font-medium">{field.name} {field.required && <span className="text-red-500">*</span>}</Label>
            {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}
            <Input aria-label={field.name}
              type="date"
              value={values[field.id] || ''}
              onChange={(e) => updateValue(field.id, e.target.value)}
            />
          </div>
        )

      case 'time':
        return (
          <div key={field.id} className="space-y-2">
            <Label className="font-medium">{field.name} {field.required && <span className="text-red-500">*</span>}</Label>
            {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}
            <Input aria-label={field.name}
              type="time"
              value={values[field.id] || ''}
              onChange={(e) => updateValue(field.id, e.target.value)}
            />
          </div>
        )

      case 'tags':
        return (
          <div key={field.id} className="space-y-2">
            <Label className="font-medium">{field.name} {field.required && <span className="text-red-500">*</span>}</Label>
            {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}
            <Input aria-label={`${field.name}, separated by commas`}
              value={values[field.id]?.join(', ') || ''}
              onChange={(e) => updateValue(field.id, e.target.value.split(',').map((s: string) => s.trim()).filter(Boolean))}
              placeholder="Enter tags separated by commas..."
            />
          </div>
        )

      default:
        return (
          <div key={field.id} className="space-y-2">
            <Label className="font-medium">{field.name}</Label>
            <Input aria-label={field.name}
              value={values[field.id] || ''}
              onChange={(e) => updateValue(field.id, e.target.value)}
              placeholder={`Enter ${field.name}...`}
            />
          </div>
        )
    }
  }

  const renderFieldValue = (field: TrackerField, value: any) => {
    if (value === undefined || value === null || value === '') return <span className="text-muted-foreground italic">--</span>
    switch (field.type) {
      case 'checkbox':
        return <span>{value ? 'Yes' : 'No'}</span>
      case 'multiselect':
      case 'tags':
        if (Array.isArray(value)) {
          return (
            <div className="flex flex-wrap gap-1">
              {value.map((v: string, i: number) => (
                <Badge key={i} variant="secondary" className="text-xs">{v}</Badge>
              ))}
            </div>
          )
        }
        return <span>{String(value)}</span>
      case 'severity':
        // 0 is a real answer ("didn't bother me"), so say it in words rather
        // than showing a bare 0 that looks like a missing value.
        return value === 0
          ? <span className="font-medium">None (didn&apos;t bother me)</span>
          : <span className="font-mono font-bold">{value}<span className="text-muted-foreground font-normal">/{severityMaxFor(field)}</span></span>
      case 'scale':
      case 'number':
        return <span className="font-mono font-bold">{value}</span>
      default:
        return <span>{String(value)}</span>
    }
  }

  // Build entries array for analytics component: flat objects with date + field values.
  // Defensive: legacy/corrupted records may be missing .content or .content.values.
  const analyticsEntries = historyEntries
    .filter(entry => entry && typeof entry === 'object')
    .map(entry => ({
      date: entry.date,
      ...((entry.content && entry.content.values) || {})
    }))

  if (isLoading) {
    return (
      <AppCanvas currentPage="custom-trackers">
        <div className="text-center py-16">
          <div className="inline-flex items-center gap-2 text-muted-foreground">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
            Loading tracker...
          </div>
        </div>
      </AppCanvas>
    )
  }

  if (!tracker) {
    return (
      <AppCanvas currentPage="custom-trackers">
        <div className="max-w-2xl mx-auto text-center py-16">
          <h1 className="text-2xl font-bold mb-4">Tracker Not Found</h1>
          <p className="text-muted-foreground mb-6">This custom tracker may have been removed or doesn't exist yet.</p>
          <Button onClick={() => router.push('/custom')} variant="outline">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Custom Trackers
          </Button>
        </div>
      </AppCanvas>
    );
  }

  return (
    <AppCanvas currentPage="custom-trackers">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between mb-4 gap-2">
          <Button onClick={() => router.push('/custom')} variant="outline">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Custom Trackers
          </Button>
          <Button
            onClick={() => router.push(`/forge?edit=${tracker.id}`)}
            variant="outline"
            title="Add, rename, or remove fields in Forge"
          >
            <Pencil className="h-4 w-4 mr-2" />
            Edit Fields
          </Button>
        </div>

        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold">{tracker.name}</h1>
          {tracker.description && (
            <p className="text-muted-foreground">{tracker.description}</p>
          )}
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="track" className="flex items-center gap-2">
              <Save className="h-4 w-4" />
              Track
            </TabsTrigger>
            <TabsTrigger value="history" className="flex items-center gap-2">
              <History className="h-4 w-4" />
              History
            </TabsTrigger>
            <TabsTrigger value="analytics" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Analytics
            </TabsTrigger>
          </TabsList>

          {/* Track Tab */}
          <TabsContent value="track" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  {editingDate ? `Editing entry for ${editingDate}` : "Today's Entry"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {tracker.fields.map(renderField)}

                <div className="flex gap-2">
                  <Button onClick={handleSave} className="flex-1" size="lg">
                    {saved ? (
                      <>
                        <CheckCircle className="h-5 w-5 mr-2" />
                        Saved!
                      </>
                    ) : (
                      <>
                        <Save className="h-5 w-5 mr-2" />
                        {editingDate ? `Save for ${editingDate}` : "Save Today's Data"}
                      </>
                    )}
                  </Button>
                  {editingDate && (
                    <Button
                      variant="outline"
                      size="lg"
                      onClick={() => {
                        setEditingDate(null)
                        setValues({})
                      }}
                    >
                      Cancel Edit
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-4">
            {!historyLoading && historyEntries.length > 0 && (
              <>
                <Card>
                  <CardContent className="pt-4 max-w-xs">
                    <HistoryRangePicker range={historyRange} idPrefix="custom-tracker" />
                  </CardContent>
                </Card>
                {/* 📈 Per-day chart (Dustin's ask, 2026-12-08) — follows the same dates as the list. */}
                <HistoryDayChart entries={rangedHistory} range={historyRange} noun="entries" />
                {rangedHistory.length === 0 && (
                  <p className="text-center text-muted-foreground py-4">Nothing logged in these dates.</p>
                )}
              </>
            )}
            {historyLoading ? (
              <div className="text-center py-8">
                <div className="inline-flex items-center gap-2 text-muted-foreground">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                  Loading history...
                </div>
              </div>
            ) : historyEntries.length === 0 ? (
              <Card>
                <CardContent className="pt-6">
                  <div className="text-center space-y-4">
                    <History className="h-12 w-12 mx-auto text-muted-foreground" />
                    <h3 className="text-lg font-semibold">No Entries Yet</h3>
                    <p className="text-muted-foreground">
                      Start tracking with <strong>{tracker.name}</strong> to see your history here.
                    </p>
                    <Button variant="outline" onClick={() => setActiveTab('track')}>
                      Go to Track
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              rangedHistory.map((entry, idx) => (
                <Card key={`${entry.date}-${idx}`}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">{entry.date}</CardTitle>
                      <div className="flex gap-1">
                        <EditEntryButton
                          what={`${tracker.name} entry`} entry={entry}
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(entry)}
                        >
                          <Pencil className="h-4 w-4" />
                        </EditEntryButton>
                        <DeleteEntryButton
                          what={`${tracker.name} entry`} entry={entry}
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(entry)}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </DeleteEntryButton>
                      </div>
                    </div>
                    {entry.content.savedAt && (
                      <p className="text-xs text-muted-foreground">
                        Saved {new Date(entry.content.savedAt).toLocaleString()}
                      </p>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="grid gap-2">
                      {tracker.fields.map(field => {
                        const val = entry.content.values?.[field.id]
                        return (
                          <div key={field.id} className="flex items-start justify-between gap-4 text-sm">
                            <span className="text-muted-foreground font-medium shrink-0">{field.name}:</span>
                            <div className="text-right">{renderFieldValue(field, val)}</div>
                          </div>
                        )
                      })}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics">
            <CustomTrackerAnalytics tracker={tracker} entries={analyticsEntries} />
          </TabsContent>
        </Tabs>
      </div>
    </AppCanvas>
  );
}
