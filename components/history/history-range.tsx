/*
 * Built by: Ace (Claude Opus 5.5)
 * Date: 2026-12-08
 *
 * Co-invented by Ren (vision) and Ace (implementation)
 * This wasn't built with compliance. It was built with defiance.
 */

/**
 * 📅📈 HISTORY RANGE + CHART — shared by every tracker's History tab.
 *
 * Asked for by Dustin (2026-12-08), in his words:
 *   📈 "It would be really cool if the tracker history could show in a chart,
 *       like a line or bar chart. Sun 3 - mon 5 - tues 2 - weds 11 …"
 *   📅 "The ability to pull data from a specific start to end date. Like I only
 *       want to see November for example."
 *
 * Three pieces, used together:
 *   • useHistoryRange()     — remembers which dates you picked (start + end).
 *   • <HistoryRangePicker>  — the "which dates?" control: quick presets
 *                             (last 7 days, this month, last month…) or your
 *                             own start and end date.
 *   • <HistoryDayChart>     — a bar (or line) chart of how many entries you
 *                             logged each day, or the average of a number the
 *                             tracker records (pain level, heart rate…). The
 *                             same numbers are always available as a plain
 *                             table underneath, for screen readers and for
 *                             anyone who'd rather read than squint at bars.
 *
 * ♿ No animation (isAnimationActive={false}): bars appear, they don't grow.
 *    Colours come from the theme (--primary), so light, dark and every Chaos
 *    theme stay readable. Both axes are labelled in words.
 *
 * 🕰️ Dates are handled as plain "yyyy-MM-dd" strings on purpose. A string like
 *    "2026-11-03" fed to `new Date()` is read as UTC midnight, which is the day
 *    BEFORE in the Americas — the classic off-by-one. We never do that here.
 */
'use client'

import React, { useCallback, useMemo, useState } from 'react'
import {
  format, subDays, startOfMonth, endOfMonth, subMonths, parse,
  differenceInCalendarDays, addDays, startOfWeek, isValid,
} from 'date-fns'
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Label,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { historyEndDay } from '@/lib/utils/local-day'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

// ─────────────────────────────────────────────────────────────────────────────
// 📅 The range
// ─────────────────────────────────────────────────────────────────────────────

export type RangePreset = '7d' | '30d' | '90d' | 'this-month' | 'last-month' | 'year' | 'all' | 'custom'

export const RANGE_PRESETS: { value: RangePreset; label: string }[] = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'this-month', label: 'This month' },
  { value: 'last-month', label: 'Last month' },
  { value: 'year', label: 'Last 12 months' },
  { value: 'all', label: 'All time' },
  { value: 'custom', label: 'Pick start & end dates…' },
]

/** "All time" starts here — earlier than any real entry. */
export const ALL_TIME_START = '2000-01-01'

const DAY_FMT = 'yyyy-MM-dd'
const today = () => format(new Date(), DAY_FMT)

/** Turn a preset into concrete start/end days (inclusive). */
export function presetToDates(preset: RangePreset): { start: string; end: string } {
  const now = new Date()
  switch (preset) {
    // "Last 7 days" = today and the 6 days before it → exactly 7 bars.
    case '7d': return { start: format(subDays(now, 6), DAY_FMT), end: today() }
    case '30d': return { start: format(subDays(now, 29), DAY_FMT), end: today() }
    case '90d': return { start: format(subDays(now, 89), DAY_FMT), end: today() }
    case 'this-month': return { start: format(startOfMonth(now), DAY_FMT), end: today() }
    case 'last-month': {
      const lm = subMonths(now, 1)
      return { start: format(startOfMonth(lm), DAY_FMT), end: format(endOfMonth(lm), DAY_FMT) }
    }
    case 'year': return { start: format(subDays(now, 364), DAY_FMT), end: today() }
    case 'all':
    case 'custom':
    default:
      return { start: ALL_TIME_START, end: today() }
  }
}

/** Read the calendar day an entry belongs to, as "yyyy-MM-dd".
 *  Prefers the entry's own `date` field (what the user picked when logging —
 *  this is what makes back-filled entries land on the right day), and only
 *  falls back to the timestamp if there's no date. */
export function entryDay(e: any): string | undefined {
  if (!e) return undefined
  if (typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(e.date)) return e.date.slice(0, 10)
  const ts = e.timestamp ?? e.createdAt ?? e.created_at
  if (ts) {
    const d = new Date(ts)
    if (isValid(d)) return format(d, DAY_FMT)
  }
  return undefined
}

export interface HistoryRange {
  preset: RangePreset
  /** first day shown, "yyyy-MM-dd" (inclusive) */
  start: string
  /** last day shown, "yyyy-MM-dd" (inclusive) */
  end: string
  setPreset: (p: RangePreset) => void
  setCustom: (start: string, end: string) => void
  /** is this "yyyy-MM-dd" day inside the range? (string compare is safe for ISO days) */
  inRange: (day: string | undefined) => boolean
  /** a short human label, e.g. "Last 30 days" or "Nov 1 – Nov 30, 2026" */
  label: string
}

export function useHistoryRange(initial: RangePreset = '30d'): HistoryRange {
  const [preset, setPresetState] = useState<RangePreset>(initial)
  const [custom, setCustomState] = useState<{ start: string; end: string }>(() => {
    // Seed custom with last month — Dustin's own example was "only November".
    return presetToDates('last-month')
  })

  const { start, end } = preset === 'custom' ? custom : presetToDates(preset)

  const setPreset = useCallback((p: RangePreset) => setPresetState(p), [])
  const setCustom = useCallback((s: string, e: string) => {
    // If someone picks an end before the start, swap them rather than show nothing.
    if (s && e && s > e) [s, e] = [e, s]
    setCustomState({ start: s, end: e })
    setPresetState('custom')
  }, [])

  const inRange = useCallback(
    // historyEndDay: keeps evening entries that older versions filed under tomorrow.
    (day: string | undefined) => !!day && day >= start && day <= historyEndDay(start, end),
    [start, end]
  )

  const label = useMemo(() => {
    if (preset !== 'custom') return RANGE_PRESETS.find(p => p.value === preset)?.label ?? ''
    return `${prettyDay(start)} – ${prettyDay(end)}`
  }, [preset, start, end])

  return { preset, start, end, setPreset, setCustom, inRange, label }
}

function toDate(day: string): Date {
  // parse() reads the string as a LOCAL calendar day (no UTC shift).
  return parse(day, DAY_FMT, new Date())
}
function prettyDay(day: string): string {
  const d = toDate(day)
  return isValid(d) ? format(d, 'MMM d, yyyy') : day
}

/** The "which dates?" control. Drop it where the old "Time window" select was. */
export function HistoryRangePicker({ range, idPrefix = 'history' }: { range: HistoryRange; idPrefix?: string }) {
  return (
    <div className="space-y-2">
      <label htmlFor={`${idPrefix}-range`} className="text-xs font-medium text-muted-foreground mb-1 block">
        Dates
      </label>
      <Select value={range.preset} onValueChange={(v) => range.setPreset(v as RangePreset)}>
        <SelectTrigger id={`${idPrefix}-range`}><SelectValue /></SelectTrigger>
        <SelectContent>
          {RANGE_PRESETS.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
        </SelectContent>
      </Select>
      {range.preset === 'custom' && (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor={`${idPrefix}-start`} className="text-xs text-muted-foreground block">From</label>
            <input
              id={`${idPrefix}-start`}
              type="date"
              value={range.start}
              max={range.end}
              onChange={(e) => e.target.value && range.setCustom(e.target.value, range.end)}
              className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor={`${idPrefix}-end`} className="text-xs text-muted-foreground block">To</label>
            <input
              id={`${idPrefix}-end`}
              type="date"
              value={range.end}
              min={range.start}
              onChange={(e) => e.target.value && range.setCustom(range.start, e.target.value)}
              className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
            />
          </div>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// 📈 The chart
// ─────────────────────────────────────────────────────────────────────────────

type Bucket = 'day' | 'week' | 'month'

interface ChartRow {
  key: string        // bucket start, "yyyy-MM-dd"
  label: string      // short axis label: "Sun 3", "Nov 3", "Nov 2026"
  fullLabel: string  // for the table + tooltip
  count: number
  avg: number | null
}

export interface HistoryDayChartProps<T> {
  entries: T[]
  range: HistoryRange
  /** which day an entry belongs to — defaults to entryDay() */
  getDay?: (e: T) => string | undefined
  /** optional number to average per day (pain level, BPM, hours slept…) */
  getValue?: (e: T) => number | undefined | null
  /** start on the average instead of the count — for once-a-day trackers
   *  (energy, sleep) where "1 entry per day" says nothing */
  defaultMetric?: 'count' | 'avg'
  /** words for that number, e.g. "pain level (0–10)" */
  valueLabel?: string
  /** how many occurrences one entry stands for (default 1). Bathroom uses this:
   *  one entry with "again at 3pm, 6pm" is three trips, not one. */
  getCount?: (e: T) => number
  /** what one entry is called, e.g. "episodes" — defaults to "entries" */
  noun?: string
  title?: string
}

export function HistoryDayChart<T>({
  entries, range, getDay = entryDay as (e: T) => string | undefined,
  getValue, getCount, valueLabel, noun = 'entries', title, defaultMetric = 'count',
}: HistoryDayChartProps<T>) {
  const hasValue = !!getValue
  const [metric, setMetric] = useState<'count' | 'avg'>(getValue ? defaultMetric : 'count')
  const [kind, setKind] = useState<'bar' | 'line'>('bar')

  const { rows, bucket } = useMemo(() => {
    // Which days belong in the chart?
    const days = entries.map(getDay).filter((d): d is string => !!d && range.inRange(d))
    let start = range.start
    // "All time" would otherwise draw 26 years of empty bars — start at the first entry.
    if (start === ALL_TIME_START) start = days.length ? days.reduce((a, b) => (a < b ? a : b)) : range.end
    // Usually the range's last day; one more if an old evening entry is filed under tomorrow.
    const end = days.reduce((a, b) => (b > a ? b : a), range.end)
    const span = Math.max(0, differenceInCalendarDays(toDate(end), toDate(start))) + 1
    // One bar per day reads well up to about three months; beyond that the bars
    // get too thin to see or tap, so group by week, and past two years by month.
    const bucket: Bucket = span <= 92 ? 'day' : span <= 731 ? 'week' : 'month'

    const keyOf = (day: string): string => {
      if (bucket === 'day') return day
      const d = toDate(day)
      if (bucket === 'week') return format(startOfWeek(d, { weekStartsOn: 0 }), DAY_FMT)
      return format(startOfMonth(d), DAY_FMT)
    }

    // Build every bucket in the range, including empty ones (a zero day is information).
    const map = new Map<string, ChartRow & { sum: number; n: number }>()
    let cursor = toDate(keyOf(start))
    const last = toDate(end)
    let guard = 0
    while (cursor <= last && guard++ < 2000) {
      const key = format(cursor, DAY_FMT)
      const label = bucket === 'day'
        ? (span <= 14 ? format(cursor, 'EEE d') : format(cursor, 'MMM d'))
        : bucket === 'week' ? format(cursor, 'MMM d') : format(cursor, 'MMM yyyy')
      const fullLabel = bucket === 'day'
        ? format(cursor, 'EEEE, MMM d, yyyy')
        : bucket === 'week' ? `Week of ${format(cursor, 'MMM d, yyyy')}` : format(cursor, 'MMMM yyyy')
      map.set(key, { key, label, fullLabel, count: 0, avg: null, sum: 0, n: 0 })
      cursor = bucket === 'day' ? addDays(cursor, 1)
        : bucket === 'week' ? addDays(cursor, 7)
        : startOfMonth(addDays(endOfMonth(cursor), 1))
    }

    for (const e of entries) {
      const day = getDay(e)
      if (!day || !range.inRange(day)) continue
      const row = map.get(keyOf(day))
      if (!row) continue
      const c = getCount ? getCount(e) : 1
      row.count += Number.isFinite(c) && c >= 0 ? c : 1
      if (getValue) {
        const v = getValue(e)
        if (typeof v === 'number' && Number.isFinite(v)) { row.sum += v; row.n += 1 }
      }
    }

    const rows: ChartRow[] = Array.from(map.values()).map(r => ({
      key: r.key, label: r.label, fullLabel: r.fullLabel, count: r.count,
      avg: r.n > 0 ? Math.round((r.sum / r.n) * 10) / 10 : null,
    }))
    return { rows, bucket }
  }, [entries, getDay, getValue, getCount, range])

  const showAvg = hasValue && metric === 'avg'
  const dataKey = showAvg ? 'avg' : 'count'
  const per = bucket === 'day' ? 'day' : bucket
  const yLabel = showAvg ? `Average ${valueLabel ?? 'value'}` : `${capitalise(noun)} per ${per}`
  const total = rows.reduce((s, r) => s + r.count, 0)
  const busiest = rows.reduce<ChartRow | null>((b, r) => (!b || r.count > b.count ? r : b), null)

  // One-sentence summary — read aloud by screen readers in place of the picture.
  const summary = total === 0
    ? `No ${noun} between ${prettyDay(range.start === ALL_TIME_START ? (rows[0]?.key ?? range.end) : range.start)} and ${prettyDay(range.end)}.`
    : `${total} ${noun} ${range.preset === 'all' ? 'so far' : range.preset === 'custom' ? `from ${range.label}` : `in the ${range.label.toLowerCase()}`}, ` +
      `shown per ${per}. Busiest ${per}: ${busiest?.fullLabel} with ${busiest?.count}.`

  // Tilt the labels when there are lots of bars so they don't overlap.
  const crowded = rows.length > 16

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">{title ?? `${capitalise(noun)} over time`}</CardTitle>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Chart options">
            {hasValue && (
              <>
                <Button size="sm" variant={metric === 'count' ? 'default' : 'outline'} aria-pressed={metric === 'count'} onClick={() => setMetric('count')}>
                  How many
                </Button>
                <Button size="sm" variant={metric === 'avg' ? 'default' : 'outline'} aria-pressed={metric === 'avg'} onClick={() => setMetric('avg')}>
                  Average {valueLabel ? shortLabel(valueLabel) : 'value'}
                </Button>
                <span className="mx-1" aria-hidden="true" />
              </>
            )}
            <Button size="sm" variant={kind === 'bar' ? 'default' : 'outline'} aria-pressed={kind === 'bar'} onClick={() => setKind('bar')}>
              📊 Bars
            </Button>
            <Button size="sm" variant={kind === 'line' ? 'default' : 'outline'} aria-pressed={kind === 'line'} onClick={() => setKind('line')}>
              📈 Line
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{summary}</p>
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <p className="text-center text-muted-foreground py-6 text-sm">Nothing logged in these dates yet.</p>
        ) : (
          <figure aria-label={summary} className="m-0">
            <div aria-hidden="true">
              <ResponsiveContainer width="100%" height={crowded ? 260 : 230}>
                {kind === 'bar' ? (
                  <BarChart data={rows} margin={{ top: 8, right: 8, left: 4, bottom: crowded ? 48 : 24 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd"
                      angle={crowded ? -40 : 0} textAnchor={crowded ? 'end' : 'middle'} height={crowded ? 56 : 32}>
                      <Label value={bucket === 'day' ? 'Day' : bucket === 'week' ? 'Week starting' : 'Month'} position="insideBottom" offset={crowded ? -40 : -16} style={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
                    </XAxis>
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={showAvg} width={44}>
                      <Label value={yLabel} angle={-90} position="insideLeft" style={{ fontSize: 11, textAnchor: 'middle', fill: 'hsl(var(--muted-foreground))' }} />
                    </YAxis>
                    <Tooltip contentStyle={{ fontSize: 12 }} labelFormatter={(_, p) => (p?.[0]?.payload as ChartRow | undefined)?.fullLabel ?? ''}
                      formatter={(v: any) => [v ?? '—', yLabel]} />
                    <Bar dataKey={dataKey} className="fill-primary" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                ) : (
                  <LineChart data={rows} margin={{ top: 8, right: 8, left: 4, bottom: crowded ? 48 : 24 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd"
                      angle={crowded ? -40 : 0} textAnchor={crowded ? 'end' : 'middle'} height={crowded ? 56 : 32}>
                      <Label value={bucket === 'day' ? 'Day' : bucket === 'week' ? 'Week starting' : 'Month'} position="insideBottom" offset={crowded ? -40 : -16} style={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
                    </XAxis>
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={showAvg} width={44}>
                      <Label value={yLabel} angle={-90} position="insideLeft" style={{ fontSize: 11, textAnchor: 'middle', fill: 'hsl(var(--muted-foreground))' }} />
                    </YAxis>
                    <Tooltip contentStyle={{ fontSize: 12 }} labelFormatter={(_, p) => (p?.[0]?.payload as ChartRow | undefined)?.fullLabel ?? ''}
                      formatter={(v: any) => [v ?? '—', yLabel]} />
                    <Line type="linear" dataKey={dataKey} stroke="hsl(var(--primary))" strokeWidth={2}
                      dot={{ r: 3, fill: 'hsl(var(--primary))' }} connectNulls={false} isAnimationActive={false} />
                  </LineChart>
                )}
              </ResponsiveContainer>
            </div>
            {/* ♿ The same numbers as text. Collapsed by default so it doesn't crowd the page. */}
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-muted-foreground">Show these numbers as a table</summary>
              <table className="mt-2 w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="py-1 pr-2">{bucket === 'day' ? 'Day' : bucket === 'week' ? 'Week' : 'Month'}</th>
                    <th scope="col" className="py-1 pr-2">{capitalise(noun)}</th>
                    {hasValue && <th scope="col" className="py-1">Average {valueLabel ?? 'value'}</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(r => (
                    <tr key={r.key} className="border-b border-border/50">
                      <td className="py-1 pr-2">{r.fullLabel}</td>
                      <td className="py-1 pr-2">{r.count}</td>
                      {hasValue && <td className="py-1">{r.avg ?? '—'}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </figure>
        )}
      </CardContent>
    </Card>
  )
}

function capitalise(s: string) { return s.charAt(0).toUpperCase() + s.slice(1) }
/** "pain level (0–10)" → "pain level" for the small toggle button. */
function shortLabel(s: string) { return s.replace(/\s*\(.*\)\s*$/, '') }
