/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 📥 CGM IMPORT CARD (Diabetes page)
 *
 * Ren, 2026-12-24: "nightscout (or a way to upload the reports?)" — both, here.
 *
 *  1. Pick a file your CGM app exported → it's read ON THIS DEVICE (nothing uploaded)
 *     → "Found: <source>, <N> readings, <dates>, <Low/High>. Import them?" → only on Yes
 *     does anything get saved.
 *  2. Nightscout: OFF until switched on. Your own https site + a read-only token, kept on
 *     this device only. One GET to that one site, then the same "Found… Import?" step.
 *
 * Saved as one 'health · glucose-sensor' row per local day (lib/glucose). Typed entries
 * in the diabetes tracker above are never touched.
 */
'use client'

import { useEffect, useId, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { getPref, setPref, removePref } from '@/lib/prefs'
import { storedDay } from '@/lib/utils/local-day'
import { isNativeApp } from '@/lib/pwa-mode'
import { parseGlucoseFile } from '@/lib/glucose/parsers'
import { summarize, type ImportSummary } from '@/lib/glucose/merge'
import { fetchNightscout, type Fetcher } from '@/lib/glucose/nightscout'
import { saveSensorReadings } from '@/lib/glucose/store'
import type { ParseOutcome, ParseResult } from '@/lib/glucose/types'

// Per-profile, this-device-only settings (localStorage via lib/prefs; never synced or exported).
const PREF_ON = 'glucose.nightscout.enabled'
const PREF_SITE = 'glucose.nightscout.site'
const PREF_TOKEN = 'glucose.nightscout.token'

const fmtDay = (d: string) => storedDay(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`

/** The "Found: …" sentence, the same for a file and for Nightscout. */
function foundSentence(r: ParseResult, s: ImportSummary): string {
  const range = s.firstDay === s.lastDay ? fmtDay(s.firstDay!) : `${fmtDay(s.firstDay!)} to ${fmtDay(s.lastDay!)}`
  const edges = s.low + s.high === 0 ? 'no Low or High readings' : `${plural(s.low, 'Low')} and ${plural(s.high, 'High')}`
  return `Found: ${r.label}, ${plural(s.readings, 'reading')}, ${range}, ${edges}. Import them?`
}

/** Fetch for Nightscout: the Tauri HTTP plugin in the app (the page's own fetch is held to
 *  the content-security-policy), plain fetch in a browser. Redirects refused either way. */
const nightscoutFetcher: Fetcher = async (url, init) => {
  if (isNativeApp()) {
    const { fetch: tauriFetch } = await import('@tauri-apps/plugin-http')
    return tauriFetch(url, { method: init.method, headers: init.headers, maxRedirections: 0 })
  }
  return window.fetch(url, init)
}

type Pending = { result: ParseResult; summary: ImportSummary }

export function GlucoseImportCard() {
  const id = useId()
  const [pending, setPending] = useState<Pending | null>(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [fileKey, setFileKey] = useState(0) // resets the file picker after each try

  const [nsOn, setNsOn] = useState(false)
  const [site, setSite] = useState('')
  const [token, setToken] = useState('')
  const [days, setDays] = useState('7')

  useEffect(() => {
    setNsOn(getPref(PREF_ON) === 'true')
    setSite(getPref(PREF_SITE) ?? '')
    setToken(getPref(PREF_TOKEN) ?? '')
  }, [])

  function show(outcome: ParseOutcome) {
    if (!outcome.ok) {
      setPending(null); setStatus('')
      setError((outcome as { message: string }).message)
      return
    }
    const summary = summarize(outcome.readings)
    setError('')
    setPending({ result: outcome, summary })
    setStatus(foundSentence(outcome, summary))
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    setBusy(true); setError(''); setStatus(`Reading ${file.name}…`); setPending(null)
    try {
      show(await parseGlucoseFile(new Uint8Array(await file.arrayBuffer())))
    } catch {
      setStatus(''); setError("That file couldn't be read. Nothing was imported.")
    } finally {
      setBusy(false); setFileKey(k => k + 1)
    }
  }

  async function onNightscout() {
    setBusy(true); setError(''); setPending(null); setStatus('Asking your Nightscout site…')
    try {
      const outcome = await fetchNightscout(site, token, Number(days), nightscoutFetcher)
      if (outcome.ok) { setPref(PREF_SITE, site.trim()); setPref(PREF_TOKEN, token.trim()) }
      show(outcome)
    } finally {
      setBusy(false)
    }
  }

  async function onConfirm() {
    if (!pending) return
    setBusy(true)
    try {
      const r = await saveSensorReadings(pending.result.source, pending.result.readings)
      setStatus(r.added + r.updated === 0
        ? 'Already imported: every one of those readings was already saved. Nothing changed.'
        : `Imported ${plural(r.added, 'new reading')}${r.updated ? ` and updated ${plural(r.updated, 'reading')}` : ''} across ${plural(r.daysWritten, 'day')}.`)
      setPending(null)
    } catch {
      setError("Saving didn't work, so nothing was changed. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  function onCancel() {
    setPending(null)
    setStatus('Not imported. Nothing was saved.')
  }

  function toggleNs(on: boolean) {
    setNsOn(on)
    setPref(PREF_ON, on ? 'true' : 'false')
  }

  function forgetNs() {
    removePref(PREF_SITE); removePref(PREF_TOKEN)
    setSite(''); setToken('')
    setStatus('Your Nightscout address and token were removed from this device.')
  }

  const skipped = pending ? Object.entries(pending.result.skipped).filter(([, n]) => n > 0) : []

  return (
    <Card className="mt-6" role="region" aria-labelledby={`${id}-title`} data-cgm-import="">
      <CardHeader className="px-3 sm:px-6">
        <CardTitle id={`${id}-title`} className="text-xl break-words">📥 Import CGM readings</CardTitle>
        <p className="text-sm text-muted-foreground">
          From a file your CGM app exported: Dexcom Clarity, LibreView, xDrip+, Tidepool, or Nightscout.
          The file is read on this device; nothing is uploaded.
        </p>
      </CardHeader>
      <CardContent className="space-y-5 px-3 sm:px-6">
        <div className="space-y-2">
          <Label htmlFor={`${id}-file`}>Choose a CGM export file</Label>
          <Input
            key={fileKey}
            id={`${id}-file`}
            type="file"
            accept=".csv,.txt,.tsv,.json,.xlsx,.zip"
            disabled={busy}
            aria-describedby={`${id}-file-hint`}
            onChange={e => onFile(e.target.files?.[0])}
          />
          <p id={`${id}-file-hint`} className="text-xs text-muted-foreground">
            CSV, JSON, a Tidepool .xlsx, or xDrip's .zip. Eversense exports aren't readable yet.
          </p>
        </div>

        <div role="status" aria-live="polite" className="space-y-2">
          {status && <p className="font-medium">{status}</p>}
          {pending && (
            <>
              {pending.result.convertedFromMmol && <p className="text-sm text-muted-foreground">Converted from mmol/L to mg/dL.</p>}
              {pending.summary.under40 > 0 && (
                <p className="text-sm text-muted-foreground">Includes {plural(pending.summary.under40, 'reading')} under 40 mg/dL, kept exactly as recorded.</p>
              )}
              {skipped.length > 0 && (
                <p className="text-sm text-muted-foreground">Not imported: {skipped.map(([why, n]) => `${n.toLocaleString()} ${why}`).join('; ')}.</p>
              )}
            </>
          )}
        </div>
        {pending && (
          <div className="flex flex-wrap gap-2">
            <Button className="h-auto min-h-10 whitespace-normal" onClick={onConfirm} disabled={busy}>Yes, import {plural(pending.summary.readings, 'reading')}</Button>
            <Button variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
          </div>
        )}
        {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}

        <div className="border-t pt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <Switch className="shrink-0" id={`${id}-ns-on`} checked={nsOn} onCheckedChange={toggleNs} />
            <Label htmlFor={`${id}-ns-on`}>Get readings from my Nightscout site</Label>
          </div>
          {nsOn && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Only your site is contacted, only when you press the button, and only to read. Your address and
                token stay on this device.
              </p>
              <div className="space-y-1">
                <Label htmlFor={`${id}-ns-site`}>Nightscout address</Label>
                <Input id={`${id}-ns-site`} type="url" inputMode="url" autoComplete="url" placeholder="https://your-site.example.org"
                  value={site} onChange={e => setSite(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`${id}-ns-token`}>Read-only token</Label>
                <Input id={`${id}-ns-token`} type="password" autoComplete="off" aria-describedby={`${id}-ns-token-hint`}
                  value={token} onChange={e => setToken(e.target.value)} />
                <p id={`${id}-ns-token-hint`} className="text-xs text-muted-foreground">
                  In Nightscout: Admin Tools → add a subject with the “readable” role, then copy its token.
                </p>
              </div>
              <div className="space-y-1">
                <Label htmlFor={`${id}-ns-days`}>How far back</Label>
                <select id={`${id}-ns-days`} value={days} onChange={e => setDays(e.target.value)}
                  className="flex min-h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option value="1">Last day</option>
                  <option value="3">Last 3 days</option>
                  <option value="7">Last 7 days</option>
                  <option value="14">Last 14 days</option>
                  <option value="30">Last 30 days</option>
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button className="h-auto min-h-10 whitespace-normal" onClick={onNightscout} disabled={busy || !site.trim()}>Check Nightscout for readings</Button>
                <Button className="h-auto min-h-10 whitespace-normal" variant="outline" onClick={forgetNs} disabled={busy}>Forget my Nightscout details</Button>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export default GlucoseImportCard
