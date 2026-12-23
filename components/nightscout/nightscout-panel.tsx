/*
 * Built by: Ace (Claude Opus 5.5)
 * Date: 2026-12-23
 *
 * Co-invented by Ren (vision) and Ace (implementation)
 * This wasn't built with compliance. It was built with defiance.
 */

/**
 * 📡 NIGHTSCOUT SCREENS: two pieces.
 *
 *  1. <NightscoutSettingsSection/>: the opt-in switch, site address, read-only token,
 *     and units. Lives in Settings → "Nightscout (CGM import)". OFF until turned on.
 *  2. <NightscoutReadingsPanel/>: on the Diabetes page's "📡 Nightscout" tab. Pick a
 *     date range, press Import, and see that day's imported readings (a small chart
 *     plus the full list), every one labelled "from Nightscout".
 *
 * 🌐 No network on load, on focus, or on a timer. The ONLY request is when the person
 *    presses "Import". Nothing is ever sent TO Nightscout: it's read-only.
 * 🩸 Every reading is shown with its real number. Low ones get a note beside them;
 *    nothing is hidden, clipped off the chart, or rounded in storage.
 */
"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2, Radio, WifiOff } from "lucide-react"
import Link from "next/link"
import {
  DEFAULT_NIGHTSCOUT_SETTINGS, canImport, normalizeSiteUrl, readingNote, displayMgdl,
  type NightscoutSettings, type NightscoutReading, type NightscoutUnits,
} from "@/lib/services/nightscout"
import {
  loadNightscoutSettings, saveNightscoutSettings, loadNightscoutDay, importNightscoutRange,
  NIGHTSCOUT_CHANGED, type ImportSummary,
} from "@/lib/nightscout/nightscout-store"

// ─────────────────────────────────────────────────────────────────────────────
// 1. ⚙️ Settings
// ─────────────────────────────────────────────────────────────────────────────

export function NightscoutSettingsSection() {
  const [s, setS] = useState<NightscoutSettings>({ ...DEFAULT_NIGHTSCOUT_SETTINGS })
  const [loaded, setLoaded] = useState(false)
  const [saved, setSaved] = useState<string | null>(null)

  useEffect(() => {
    loadNightscoutSettings().then(v => { setS(v); setLoaded(true) })
  }, [])

  const save = async (next: NightscoutSettings) => {
    setS(next)
    await saveNightscoutSettings(next)
    setSaved('Saved.')
  }

  const urlProblem = s.siteUrl && !normalizeSiteUrl(s.siteUrl) ? 'That does not look like a web address.' : null

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Bring your CGM readings in from your own Nightscout site. <strong>Read-only</strong>: Command
        only asks for readings and never changes anything on your site. Off until you turn it on.
      </p>

      {/* flex-wrap: at big text sizes the switch drops under its label instead of squeezing it */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Label htmlFor="ns-enabled" className="text-base min-w-[8rem] flex-1">Import from Nightscout</Label>
        <Switch
          id="ns-enabled"
          checked={s.enabled}
          disabled={!loaded}
          onCheckedChange={(v) => save({ ...s, enabled: v === true })}
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor="ns-url">Your Nightscout site address</Label>
        <Input
          id="ns-url"
          inputMode="url"
          autoComplete="off"
          value={s.siteUrl}
          onChange={(e) => { setS({ ...s, siteUrl: e.target.value }); setSaved(null) }}
          aria-describedby={urlProblem ? "ns-url-help ns-url-problem" : "ns-url-help"}
        />
        {/* the example lives under the box, not as a placeholder: a placeholder gets cut off on a phone at big text */}
        <p id="ns-url-help" className="text-xs text-muted-foreground">The address you open your Nightscout at, starting with https://</p>
        {urlProblem && <p id="ns-url-problem" className="text-sm text-destructive">{urlProblem}</p>}
      </div>

      <div className="space-y-1">
        <Label htmlFor="ns-token">Read-only access token</Label>
        <Input
          id="ns-token"
          type="password"
          autoComplete="off"
          value={s.token}
          onChange={(e) => { setS({ ...s, token: e.target.value }); setSaved(null) }}
          aria-describedby="ns-token-help"
        />
        <p id="ns-token-help" className="text-xs text-muted-foreground">
          In Nightscout: Admin Tools → Add new Subject → role <strong>readable</strong>, then copy its
          access token. Please don&apos;t use your API secret: a readable token can only look.
          The token is stored in your PIN-encrypted profile.
        </p>
      </div>

      <div className="space-y-1">
        <Label htmlFor="ns-units">Units on your site</Label>
        <Select value={s.units} onValueChange={(v) => { setS({ ...s, units: v as NightscoutUnits }); setSaved(null) }}>
          <SelectTrigger id="ns-units"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="auto">Automatic</SelectItem>
            <SelectItem value="mg/dl">mg/dL</SelectItem>
            <SelectItem value="mmol">mmol/L</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          Nightscout stores readings in mg/dL even when it shows mmol/L, so Automatic (recommended) is right
          for almost everyone. mmol/L readings are converted to mg/dL and the original number is kept too.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => save({ ...s, siteUrl: normalizeSiteUrl(s.siteUrl) ?? s.siteUrl })} disabled={!loaded || !!urlProblem}>
          Save
        </Button>
        {saved && <span className="text-sm text-foreground" role="status">{saved}</span>}
      </div>

      <p className="text-xs text-muted-foreground">
        Imported readings show up on <Link href="/diabetes" className="underline">Diabetes → 📡 Nightscout</Link>.
      </p>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. 🩸 Readings (Diabetes page tab)
// ─────────────────────────────────────────────────────────────────────────────

function todayKey() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function daysAgoKey(n: number) {
  const d = new Date(); d.setDate(d.getDate() - n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
/** local midnight at the start of a YYYY-MM-DD day */
function startOfDayMs(key: string) { return new Date(key + 'T00:00:00').getTime() }

function summaryText(r: ImportSummary): string {
  switch (r.kind) {
    case 'ok':
      return r.received === 0
        ? 'No readings on your site for those dates.'
        : `Got ${r.received} reading${r.received === 1 ? '' : 's'}; ${r.added} new${r.added === r.received ? '' : ` (${r.received - r.added} already here)`}.` +
          (r.unit === 'mmol/L' ? ' Converted from mmol/L.' : '')
    case 'offline': return "Couldn't reach your Nightscout site right now (offline, or the site is asleep). Nothing changed; try again any time."
    case 'not-allowed': return r.reason
    case 'error': return r.message
  }
}

/** A small line chart of one day's readings. The y-axis always reaches down to the
 *  lowest reading, so a low is never cut off the bottom. */
function DayChart({ readings }: { readings: NightscoutReading[] }) {
  if (readings.length < 2) return null
  const W = 600, H = 160, PAD = 8
  const vals = readings.map(r => r.mg_dl)
  const lo = Math.min(40, ...vals), hi = Math.max(250, ...vals)
  const t0 = readings[0].epoch_ms, t1 = readings[readings.length - 1].epoch_ms || t0 + 1
  const x = (ms: number) => PAD + ((ms - t0) / Math.max(1, t1 - t0)) * (W - 2 * PAD)
  const y = (v: number) => PAD + (1 - (v - lo) / (hi - lo)) * (H - 2 * PAD)
  const path = readings.map((r, i) => `${i ? 'L' : 'M'}${x(r.epoch_ms).toFixed(1)},${y(r.mg_dl).toFixed(1)}`).join(' ')
  const lowest = readings.reduce((a, b) => (b.mg_dl < a.mg_dl ? b : a))
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-40"
      role="img"
      aria-label={`Glucose from Nightscout: ${readings.length} readings, lowest ${displayMgdl(lowest.mg_dl)} mg/dL, highest ${displayMgdl(Math.max(...vals))} mg/dL`}
    >
      {/* target band 70–180, drawn faintly */}
      <rect x={PAD} width={W - 2 * PAD} y={y(180)} height={Math.max(0, y(70) - y(180))} className="fill-primary/10" />
      <line x1={PAD} x2={W - PAD} y1={y(70)} y2={y(70)} className="stroke-destructive/60" strokeDasharray="4 4" />
      <path d={path} fill="none" className="stroke-primary" strokeWidth={2} />
      {readings.filter(r => r.mg_dl < 70).map(r => (
        <circle key={r.id} cx={x(r.epoch_ms)} cy={y(r.mg_dl)} r={3.5} className="fill-destructive" />
      ))}
    </svg>
  )
}

export function NightscoutReadingsPanel() {
  const [settings, setSettings] = useState<NightscoutSettings | null>(null)
  const [from, setFrom] = useState(daysAgoKey(1))
  const [to, setTo] = useState(todayKey())
  const [day, setDay] = useState(todayKey())
  const [readings, setReadings] = useState<NightscoutReading[]>([])
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ImportSummary | null>(null)

  const refresh = useCallback(async () => {
    setSettings(await loadNightscoutSettings())
    setReadings(await loadNightscoutDay(day))
  }, [day])

  useEffect(() => {
    refresh()
    const on = () => { refresh() }
    window.addEventListener(NIGHTSCOUT_CHANGED, on)
    return () => window.removeEventListener(NIGHTSCOUT_CHANGED, on)
  }, [refresh])

  const allowed = settings ? canImport(settings) : null

  const runImport = async () => {
    setBusy(true); setResult(null)
    try {
      const fromMs = startOfDayMs(from)
      const toMs = startOfDayMs(to) + 24 * 60 * 60 * 1000 // through the end of the "to" day
      setResult(await importNightscoutRange(fromMs, toMs))
      setReadings(await loadNightscoutDay(day))
    } finally {
      setBusy(false)
    }
  }

  const lowest = useMemo(() => readings.length ? readings.reduce((a, b) => (b.mg_dl < a.mg_dl ? b : a)) : null, [readings])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Radio className="h-5 w-5" aria-hidden="true" />
          From Nightscout
        </CardTitle>
        <CardDescription>
          CGM readings copied in from your Nightscout site. Read-only: nothing is sent back.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {settings && !allowed?.ok && (
          <p className="text-sm" role="status">
            {(allowed as { reason: string }).reason}{' '}
            <Link href="/settings?section=nightscout" className="underline">Set it up in Settings</Link>.
          </p>
        )}

        {settings && allowed?.ok && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <Label htmlFor="ns-from">From</Label>
                <Input id="ns-from" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="w-40" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ns-to">To</Label>
                <Input id="ns-to" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="w-40" />
              </div>
              <Button onClick={runImport} disabled={busy || !from || !to || from > to}>
                {busy ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />Importing…</> : 'Import'}
              </Button>
            </div>
            {result && (
              <p className="text-sm flex items-start gap-2" role="status">
                {result.kind === 'offline' && <WifiOff className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />}
                <span>{summaryText(result)}</span>
              </p>
            )}
          </div>
        )}

        <div className="space-y-2 border-t pt-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label htmlFor="ns-day">Show day</Label>
              <Input id="ns-day" type="date" value={day} onChange={(e) => setDay(e.target.value)} className="w-40" />
            </div>
            {readings.length > 0 && (
              <p className="text-sm text-muted-foreground">
                {readings.length} reading{readings.length === 1 ? '' : 's'}
                {lowest && <> · lowest <strong>{displayMgdl(lowest.mg_dl)}</strong> mg/dL at {new Date(lowest.epoch_ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</>}
              </p>
            )}
          </div>

          {readings.length === 0 ? (
            <p className="text-sm text-muted-foreground">No Nightscout readings saved for this day.</p>
          ) : (
            <>
              <DayChart readings={readings} />
              {/* tabIndex=0: a scrolling list must be reachable by keyboard so it can be scrolled with arrow keys */}
              <ul tabIndex={0} className="max-h-80 overflow-y-auto divide-y rounded-md border focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" aria-label="Nightscout readings for this day">
                {[...readings].reverse().map(r => {
                  const note = readingNote(r.mg_dl)
                  return (
                    <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
                      <span className="w-20 tabular-nums">{new Date(r.epoch_ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
                      <span className={`font-semibold tabular-nums ${r.mg_dl < 70 ? 'text-destructive' : ''}`}>
                        {displayMgdl(r.mg_dl)} mg/dL
                        {r.original_unit === 'mmol/L' && <span className="font-normal text-muted-foreground"> ({r.original_value} mmol/L)</span>}
                      </span>
                      {r.trend_arrow ? <span aria-label={r.direction}>{r.trend_arrow}</span> : r.direction ? <span className="text-muted-foreground">{r.direction}</span> : null}
                      <Badge variant="outline" className="text-xs">from Nightscout</Badge>
                      {note && <span className="basis-full text-xs text-muted-foreground">{note}</span>}
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
