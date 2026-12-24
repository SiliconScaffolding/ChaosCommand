/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 📥 CGM FILE READERS: one per format, picked by looking at the header row.
 *
 * Everything here is pure: text (or bytes) in, readings out. Nothing leaves the device.
 *
 *  Format               How we know it                                  Where the day comes from
 *  ───────────────────  ──────────────────────────────────────────────  ─────────────────────────
 *  Dexcom Clarity CSV   header has Timestamp + Event Type + Glucose Value  wall clock as printed
 *  LibreView CSV        header (line 2 or 3) has Device Timestamp + Record Type   wall clock as printed
 *  xDrip+ (SiDiary)     header is DAY;TIME;UDT_CGMS;...                  wall clock as printed
 *  Tidepool .xlsx       a sheet named "CGM" with Local Time / Value / Units   "Local Time" column
 *  Tidepool CSV         that same CGM sheet, saved as CSV                 "Local Time" column
 *  Tidepool JSON        objects with type "cbg"                           time + timezoneOffset
 *  Nightscout JSON      objects with sgv + date (epoch ms)                device's time zone
 *  Eversense            NOT YET: we haven't seen a real export layout, so we say so and import nothing.
 *
 * The rules every reader keeps:
 *  - Sensor readings only. Fingersticks and calibrations are counted and reported as
 *    "skipped", never mixed in with the sensor's numbers.
 *  - "Low"/"High" (below/above what the sensor can read) are KEPT as the device's floor
 *    or ceiling with a flag: Dexcom 40/400, Libre 40/500. Never dropped, never invented.
 *  - mmol/L is converted to mg/dL (×18.0182, whole numbers).
 *  - No plausibility filter. A 19 is a 19.
 */

import { detectDelimiter, findColumn, readNumber, splitLines, splitRow, type Delimiter } from './csv'
import { detectDayOrder, excelSerialToLocal, instantToLocal, instantWithOffsetToLocal, mmolToMgdl, readTimestamp, type LocalStamp } from './time'
import { listZip, looksLikeZip, readXlsxSheet, xlsxSheetNames, type Cell } from './zip'
import { SOURCE_LABELS, type EdgeFlag, type GlucoseSource, type ParseOutcome, type ParsedReading, type ParseResult } from './types'

export interface ParseOptions {
  /** IANA zone for converting instants (Nightscout). Default: the device's own zone. */
  timeZone?: string
}

/** The floor and ceiling each device prints "Low"/"High" past. */
export const EDGES: Record<GlucoseSource, { lo: number; hi: number }> = {
  dexcom: { lo: 40, hi: 400 },     // Clarity: "Low" < 40, "High" > 400
  libre: { lo: 40, hi: 500 },      // FreeStyle Libre 2/3 readers & app: "LO" < 40, "HI" > 500
  eversense: { lo: 40, hi: 400 },  // Eversense reads 40–400 (unused until we can read its files)
  xdrip: { lo: 40, hi: 400 },      // SiDiary export writes numbers only; here for completeness
  tidepool: { lo: 40, hi: 400 },   // Tidepool stores numbers; here for completeness
  nightscout: { lo: 40, hi: 400 }, // Nightscout stores numbers; here for completeness
}

const LOW_WORD = /^(low|lo|niedrig)$/i
const HIGH_WORD = /^(high|hi|hoch)$/i

/** A sensor value cell → mg/dL (+ flag), or null if it's empty / not a reading. */
function readGlucoseCell(raw: string, delim: Delimiter, mmol: boolean, source: GlucoseSource): { mgdl: number; flag?: EdgeFlag } | null {
  const s = String(raw ?? '').trim()
  if (LOW_WORD.test(s)) return { mgdl: EDGES[source].lo, flag: 'lo' }
  if (HIGH_WORD.test(s)) return { mgdl: EDGES[source].hi, flag: 'hi' }
  const n = readNumber(s, delim)
  if (n == null) return null
  return { mgdl: mmol ? mmolToMgdl(n) : Math.round(n) }
}

function result(source: GlucoseSource, readings: ParsedReading[], skipped: Record<string, number>, mmol: boolean, label?: string): ParseOutcome {
  if (readings.length === 0) {
    return { ok: false, message: `This looks like a ${label ?? SOURCE_LABELS[source]} file, but it has no sensor readings in it.` }
  }
  return { ok: true, source, label: label ?? SOURCE_LABELS[source], readings, skipped, convertedFromMmol: mmol }
}

const bump = (o: Record<string, number>, k: string) => { o[k] = (o[k] ?? 0) + 1 }
const SKIP_FINGERSTICK = 'fingersticks and calibrations (not from the sensor)'
const SKIP_OTHER = 'insulin, food, notes and other rows'
const SKIP_UNREADABLE = 'rows with a time or value we could not read'
const SKIP_EMPTY = 'sensor rows with no value'

const push = (out: ParsedReading[], at: LocalStamp, v: { mgdl: number; flag?: EdgeFlag }) =>
  out.push(v.flag ? { day: at.day, minute: at.minute, mgdl: v.mgdl, flag: v.flag } : { day: at.day, minute: at.minute, mgdl: v.mgdl })

// ── Dexcom Clarity ───────────────────────────────────────────────────────────

function parseClarity(lines: string[], headerAt: number): ParseOutcome {
  const delim = detectDelimiter(lines[headerAt])
  const h = splitRow(lines[headerAt], delim)
  const iTs = findColumn(h, /^(timestamp|zeitstempel)/i)
  const iType = findColumn(h, /^(event type|ereignistyp)/i)
  const iVal = findColumn(h, /(glucose value|glukosewert)/i)
  const mmol = /mmol/i.test(h[iVal] ?? '')
  const out: ParsedReading[] = []
  const skipped: Record<string, number> = {}
  for (let i = headerAt + 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue
    const row = splitRow(lines[i], delim)
    const ts = row[iTs] ?? ''
    if (!ts) continue // the patient/device/alert-settings block at the top has no timestamp
    const type = (row[iType] ?? '').toUpperCase()
    if (type !== 'EGV') { bump(skipped, type === 'CALIBRATION' ? SKIP_FINGERSTICK : SKIP_OTHER); continue }
    const at = readTimestamp(ts)
    if (!at) { bump(skipped, SKIP_UNREADABLE); continue }
    const v = readGlucoseCell(row[iVal] ?? '', delim, mmol, 'dexcom')
    if (!v) { bump(skipped, row[iVal] ? SKIP_UNREADABLE : SKIP_EMPTY); continue }
    push(out, at, v)
  }
  return result('dexcom', out, skipped, mmol)
}

// ── FreeStyle LibreView ──────────────────────────────────────────────────────

function parseLibre(lines: string[], headerAt: number): ParseOutcome {
  const delim = detectDelimiter(lines[headerAt])
  const h = splitRow(lines[headerAt], delim)
  const iTs = findColumn(h, /device timestamp/i)
  const iType = findColumn(h, /record type/i)
  const iHist = findColumn(h, /historic glucose/i)
  const iScan = findColumn(h, /scan glucose/i)
  const mmol = /mmol/i.test(h[iHist] ?? h[iScan] ?? '')
  const rows = lines.slice(headerAt + 1).filter(l => l.trim()).map(l => splitRow(l, delim))
  const order = detectDayOrder(rows.map(r => r[iTs] ?? ''))
  const out: ParsedReading[] = []
  const skipped: Record<string, number> = {}
  for (const row of rows) {
    const type = (row[iType] ?? '').trim()
    // 0 = automatic (historic) sensor reading, 1 = scan. 2 = strip (fingerstick). The rest: insulin, food, notes…
    const col = type === '0' ? iHist : type === '1' ? iScan : -1
    if (col < 0) { bump(skipped, type === '2' ? SKIP_FINGERSTICK : SKIP_OTHER); continue }
    const at = readTimestamp(row[iTs] ?? '', order)
    if (!at) { bump(skipped, SKIP_UNREADABLE); continue }
    const v = readGlucoseCell(row[col] ?? '', delim, mmol, 'libre')
    if (!v) { bump(skipped, row[col] ? SKIP_UNREADABLE : SKIP_EMPTY); continue }
    push(out, at, v)
  }
  return result('libre', out, skipped, mmol)
}

// ── xDrip+ "Export to CSV (SiDiary)" ─────────────────────────────────────────
// Format from xDrip's own source (DatabaseUtil.saveCSV): header
// DAY;TIME;UDT_CGMS;BG_LEVEL;CH_GR;BOLUS;REMARK, dates dd.MM.yyyy;HH:mm,
// sensor values in UDT_CGMS as whole mg/dL. BG_LEVEL rows are calibrations.

function parseXdrip(lines: string[], headerAt: number): ParseOutcome {
  const delim: Delimiter = ';'
  const h = splitRow(lines[headerAt], delim).map(x => x.toUpperCase())
  const iDay = h.indexOf('DAY'), iTime = h.indexOf('TIME'), iCgm = h.indexOf('UDT_CGMS'), iBg = h.indexOf('BG_LEVEL')
  const out: ParsedReading[] = []
  const skipped: Record<string, number> = {}
  for (let i = headerAt + 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue
    const row = splitRow(lines[i], delim)
    const cgm = row[iCgm] ?? ''
    if (!cgm) { bump(skipped, row[iBg] ? SKIP_FINGERSTICK : SKIP_OTHER); continue }
    const at = readTimestamp(`${row[iDay] ?? ''} ${row[iTime] ?? ''}`, 'dmy')
    if (!at) { bump(skipped, SKIP_UNREADABLE); continue }
    const v = readGlucoseCell(cgm, delim, false, 'xdrip')
    if (!v) { bump(skipped, SKIP_UNREADABLE); continue }
    push(out, at, v)
  }
  return result('xdrip', out, skipped, false)
}

// ── Tidepool ─────────────────────────────────────────────────────────────────

const isMmol = (units: unknown) => /mmol/i.test(String(units ?? ''))

/** Shared by the Tidepool CSV and .xlsx readers: rows from the "CGM" sheet. */
function parseTidepoolTable(rows: Cell[][]): ParseOutcome {
  const h = (rows[0] ?? []).map(x => String(x ?? ''))
  const iLocal = findColumn(h, /^local time$/i)
  const iType = findColumn(h, /^tidepool data type$/i)
  const iVal = findColumn(h, /^value$/i)
  const iUnits = findColumn(h, /^units$/i)
  if (iLocal < 0 || iVal < 0) return { ok: false, message: "This Tidepool file doesn't have the Local Time and Value columns we need." }
  const out: ParsedReading[] = []
  const skipped: Record<string, number> = {}
  let anyMmol = false
  for (const row of rows.slice(1)) {
    if (!row || row.every(c => c == null || c === '')) continue
    const type = String(row[iType] ?? 'cbg').toLowerCase()
    if (type !== 'cbg') { bump(skipped, type === 'smbg' ? SKIP_FINGERSTICK : SKIP_OTHER); continue }
    const t = row[iLocal]
    const at = typeof t === 'number' ? excelSerialToLocal(t) : readTimestamp(String(t ?? ''))
    if (!at) { bump(skipped, SKIP_UNREADABLE); continue }
    const mmol = isMmol(row[iUnits])
    anyMmol ||= mmol
    const v = readGlucoseCell(String(row[iVal] ?? ''), ',', mmol, 'tidepool')
    if (!v) { bump(skipped, row[iVal] == null ? SKIP_EMPTY : SKIP_UNREADABLE); continue }
    push(out, at, v)
  }
  return result('tidepool', out, skipped, anyMmol)
}

/**
 * Tidepool's JSON data objects. Each cbg has `time` (UTC) and usually `timezoneOffset`
 * (minutes the person's clock was off UTC then) — that is Tidepool's own corrected
 * local time, so we use it first. Without it, the device's zone. `deviceTime` is last
 * because device clocks are often simply wrong.
 * Units: as labelled; unlabelled values are mmol/L, Tidepool's internal unit.
 */
function parseTidepoolJson(items: any[], opts: ParseOptions): ParseOutcome {
  const out: ParsedReading[] = []
  const skipped: Record<string, number> = {}
  let anyMmol = false
  for (const it of items) {
    const type = String(it?.type ?? '').toLowerCase()
    if (type !== 'cbg') { bump(skipped, type === 'smbg' ? SKIP_FINGERSTICK : SKIP_OTHER); continue }
    let at: LocalStamp | null = null
    const ms = typeof it.time === 'string' ? Date.parse(it.time) : NaN
    if (Number.isFinite(ms) && typeof it.timezoneOffset === 'number') at = instantWithOffsetToLocal(ms, it.timezoneOffset)
    else if (Number.isFinite(ms)) at = instantToLocal(ms, opts.timeZone)
    else if (typeof it.deviceTime === 'string') at = readTimestamp(it.deviceTime)
    if (!at) { bump(skipped, SKIP_UNREADABLE); continue }
    const mmol = it.units == null ? true : isMmol(it.units)
    anyMmol ||= mmol
    const n = typeof it.value === 'number' ? it.value : Number(it.value)
    if (!Number.isFinite(n)) { bump(skipped, SKIP_UNREADABLE); continue }
    push(out, at, { mgdl: mmol ? mmolToMgdl(n) : Math.round(n) })
  }
  return result('tidepool', out, skipped, anyMmol)
}

// ── Nightscout ───────────────────────────────────────────────────────────────

/**
 * Nightscout entries (from entries.json or the API). `sgv` is always mg/dL; `date` is
 * epoch ms (dateString is the fallback). Non-sgv entries (mbg = meter, cal) are skipped.
 * Numbers are stored exactly as Nightscout has them. Some uploaders use small numbers
 * as sensor error codes; we don't guess which — they show up in the "under 40" count
 * on the confirmation so the person sees them before importing.
 */
export function parseNightscoutEntries(items: any[], opts: ParseOptions = {}): ParseOutcome {
  const out: ParsedReading[] = []
  const skipped: Record<string, number> = {}
  for (const it of items) {
    const type = String(it?.type ?? 'sgv').toLowerCase()
    if (type !== 'sgv' || it?.sgv == null) { bump(skipped, type === 'mbg' || type === 'cal' ? SKIP_FINGERSTICK : SKIP_OTHER); continue }
    const ms = typeof it.date === 'number' ? it.date : Date.parse(String(it.dateString ?? ''))
    if (!Number.isFinite(ms)) { bump(skipped, SKIP_UNREADABLE); continue }
    const n = Number(it.sgv)
    if (!Number.isFinite(n)) { bump(skipped, SKIP_UNREADABLE); continue }
    push(out, instantToLocal(ms, opts.timeZone), { mgdl: Math.round(n) })
  }
  return result('nightscout', out, skipped, false)
}

// ── Picking the reader ───────────────────────────────────────────────────────

const NOT_RECOGNIZED =
  "We don't recognize this file yet. We can read Dexcom Clarity CSV, LibreView CSV, xDrip+ CSV (SiDiary), " +
  'Tidepool (.xlsx, CSV of the CGM sheet, or JSON) and Nightscout entries.json. Nothing was imported.'
const EVERSENSE_NOT_YET =
  "This looks like an Eversense file. We haven't seen the layout of Eversense exports yet, so rather than guess, " +
  'nothing was imported. (If your Eversense readings also go to xDrip+, Nightscout or Tidepool, those exports and the Nightscout button work.)'

/** Read CGM data from text (CSV or JSON). */
export function parseGlucoseText(text: string, opts: ParseOptions = {}): ParseOutcome {
  const trimmed = text.replace(/^\uFEFF/, '').trimStart()

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    let data: any
    try { data = JSON.parse(trimmed) } catch { return { ok: false, message: "This file looks like JSON but couldn't be read. Nothing was imported." } }
    const items: any[] = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : Array.isArray(data?.entries) ? data.entries : []
    if (items.some(x => x && 'sgv' in x)) return parseNightscoutEntries(items, opts)
    if (items.some(x => x && String(x.type).toLowerCase() === 'cbg')) return parseTidepoolJson(items, opts)
    return { ok: false, message: NOT_RECOGNIZED }
  }

  const lines = splitLines(text)
  const head = lines.slice(0, 20)
  for (let i = 0; i < head.length; i++) {
    const l = head[i]
    if (/^"?DAY"?;"?TIME"?;"?UDT_CGMS/i.test(l.trim())) return parseXdrip(lines, i)
    if (/device timestamp/i.test(l) && /record type/i.test(l)) return parseLibre(lines, i)
    if (/(timestamp|zeitstempel)/i.test(l) && /(event type|ereignistyp)/i.test(l) && /(glucose value|glukosewert)/i.test(l)) return parseClarity(lines, i)
    if (/tidepool data type/i.test(l) && /local time/i.test(l)) {
      const delim = detectDelimiter(l)
      return parseTidepoolTable(lines.slice(i).filter(x => x.trim()).map(x => splitRow(x, delim)))
    }
  }
  if (head.some(l => /eversense/i.test(l))) return { ok: false, message: EVERSENSE_NOT_YET }
  return { ok: false, message: NOT_RECOGNIZED }
}

/** Turn raw bytes into text, honoring a UTF-16 byte-order mark if there is one. */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2))
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes.subarray(2))
  return new TextDecoder('utf-8').decode(bytes)
}

/** Read CGM data from a file's bytes: CSV, JSON, a Tidepool .xlsx, or a zip with one of those inside. */
export async function parseGlucoseFile(bytes: Uint8Array, opts: ParseOptions = {}): Promise<ParseOutcome> {
  if (!looksLikeZip(bytes)) return parseGlucoseText(decodeText(bytes), opts)
  let entries
  try { entries = listZip(bytes) } catch { return { ok: false, message: "This file looks compressed but couldn't be opened. Nothing was imported." } }
  try {
    if (entries.some(e => e.name === 'xl/workbook.xml')) {
      const names = await xlsxSheetNames(entries)
      if (!names.includes('CGM')) return { ok: false, message: NOT_RECOGNIZED + ' (In a Tidepool spreadsheet, we look for the sheet named "CGM".)' }
      const rows = await readXlsxSheet(entries, 'CGM')
      return rows ? parseTidepoolTable(rows) : { ok: false, message: NOT_RECOGNIZED }
    }
    // A zip with a CSV or JSON inside (xDrip+ saves its CSV export this way).
    for (const e of entries.filter(x => /\.(csv|txt|json)$/i.test(x.name))) {
      const outcome = parseGlucoseText(decodeText(await e.read()), opts)
      if (outcome.ok) return outcome
    }
  } catch (err) {
    return { ok: false, message: `This file couldn't be unpacked (${err instanceof Error ? err.message : 'unknown problem'}). Nothing was imported.` }
  }
  return { ok: false, message: NOT_RECOGNIZED }
}

export type { ParseResult }
