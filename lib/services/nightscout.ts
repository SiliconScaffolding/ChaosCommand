/*
 * Built by: Ace (Claude Opus 5.5)
 * Date: 2026-12-23
 *
 * Co-invented by Ren (vision) and Ace (implementation)
 * This wasn't built with compliance. It was built with defiance.
 */

/**
 * 📡🩸 NIGHTSCOUT IMPORT: the pure part (no database, no network, no '@/' imports).
 *
 * Ren, 2026-12-13: "it might be cool at some point if we could upload Nightscout
 * or Tidepool". This file turns what a Nightscout site sends back into Command's
 * glucose readings. It is kept free of the database and the network on purpose,
 * so the golden tests (npm test) can check every rule here with fake data.
 *
 * 🔒 READ-ONLY, OPT-IN. Command only ever ASKS Nightscout for readings
 *    (GET /api/v1/entries.json). It never writes to the site. And it does
 *    nothing at all until the person turns it on (DEFAULT_NIGHTSCOUT_SETTINGS
 *    has enabled: false, and canImport() says no until it is on AND filled in).
 *
 * 🩸 LOW NUMBERS ARE THE POINT. Some people (Ren among them) run low a lot and
 *    don't feel it. So this file NEVER drops a reading for being low, and NEVER
 *    rounds the stored number. A 39, a 22, even a single digit: kept, as sent.
 *    The label can add context ("at or below the sensor's floor"); it never hides.
 *
 * 🔑 THE TOKEN NEVER GETS PRINTED. redactUrl() is the only way a Nightscout URL
 *    goes into a message or a log.
 */

// ─────────────────────────────────────────────────────────────────────────────
// ⚙️ Settings (the opt-in switch + where the site is)
// ─────────────────────────────────────────────────────────────────────────────

/** How the numbers on this person's site are stored.
 *  - 'auto'  : trust Nightscout's own rule (sgv is stored in mg/dL), and only
 *              switch to mmol/L if a whole batch clearly looks like mmol (see detectUnits)
 *  - 'mg/dl' : always mg/dL
 *  - 'mmol'  : always mmol/L (converted to mg/dL for Command, original kept too) */
export type NightscoutUnits = 'auto' | 'mg/dl' | 'mmol'

export interface NightscoutSettings {
  /** The opt-in switch. OFF until the person turns it on. */
  enabled: boolean
  /** e.g. https://my-site.example.com (no trailing path needed) */
  siteUrl: string
  /** A READ-ONLY access token made in Nightscout's Admin Tools (role: readable). */
  token: string
  units: NightscoutUnits
}

/** 🚦 Off by default. Nothing is fetched until a person flips this on. */
export const DEFAULT_NIGHTSCOUT_SETTINGS: Readonly<NightscoutSettings> = Object.freeze({
  enabled: false,
  siteUrl: '',
  token: '',
  units: 'auto' as NightscoutUnits,
})

/** Take whatever was saved (or nothing) and give back complete settings.
 *  Anything missing or the wrong shape falls back to the safe default: OFF. */
export function resolveNightscoutSettings(stored: unknown): NightscoutSettings {
  const s = (stored && typeof stored === 'object') ? stored as Record<string, unknown> : {}
  const units = s.units === 'mg/dl' || s.units === 'mmol' || s.units === 'auto' ? s.units : 'auto'
  return {
    enabled: s.enabled === true, // only a real `true` turns it on; "yes", 1, etc. do not
    siteUrl: typeof s.siteUrl === 'string' ? s.siteUrl.trim() : '',
    token: typeof s.token === 'string' ? s.token.trim() : '',
    units,
  }
}

/** Clean up what a person typed as their site address. Returns null if it can't be a site.
 *  Accepts "my-site.example.com" (adds https://), strips a trailing slash, and drops any
 *  path a person pasted by accident (".../api/v1/entries", "/#/report"). */
export function normalizeSiteUrl(raw: string): string | null {
  let s = (raw || '').trim()
  if (!s) return null
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) {
    if (!/^https?:\/\//i.test(s)) return null // ftp://, file://, etc.: not a Nightscout site
  } else {
    s = 'https://' + s // "my-site.example.com" → https://my-site.example.com
  }
  try {
    const u = new URL(s)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
    if (!u.hostname) return null
    return `${u.protocol}//${u.host}`
  } catch {
    return null
  }
}

/** Is the import allowed to run? Needs the switch ON, a real site, and a token. */
export function canImport(settings: NightscoutSettings): { ok: true } | { ok: false; reason: string } {
  if (!settings.enabled) return { ok: false, reason: 'Nightscout import is turned off.' }
  if (!normalizeSiteUrl(settings.siteUrl)) return { ok: false, reason: 'Add your Nightscout site address first.' }
  if (!settings.token) return { ok: false, reason: 'Add a read-only access token first.' }
  return { ok: true }
}

// ─────────────────────────────────────────────────────────────────────────────
// 🔗 Building the request (and never printing the token)
// ─────────────────────────────────────────────────────────────────────────────

/** How many readings to ask for per page. A CGM sends ~288 a day (every 5 min). */
export const PAGE_SIZE = 1000

/** The address for one page of sgv readings between fromMs (included) and toMs (excluded). */
export function buildEntriesUrl(siteUrl: string, token: string, fromMs: number, toMs: number, count = PAGE_SIZE): string {
  const base = normalizeSiteUrl(siteUrl)
  if (!base) throw new Error('That does not look like a Nightscout site address.')
  const q = new URLSearchParams()
  q.set('find[type]', 'sgv')
  q.set('find[date][$gte]', String(fromMs))
  q.set('find[date][$lt]', String(toMs))
  q.set('count', String(count))
  if (token) q.set('token', token)
  return `${base}/api/v1/entries.json?${q.toString()}`
}

/** Hide the token in any URL before it goes near a message or a log. */
export function redactUrl(url: string): string {
  return url.replace(/([?&]token=)[^&#]*/gi, '$1[hidden]')
}

// ─────────────────────────────────────────────────────────────────────────────
// 🩸 Turning Nightscout entries into Command readings
// ─────────────────────────────────────────────────────────────────────────────

/** mg/dL per mmol/L for glucose (molar mass 180.16 g/mol ÷ 10). */
export const MGDL_PER_MMOL = 18.0182

/** One glucose reading, as Command keeps it. */
export interface NightscoutReading {
  /** stable id: "ns-<epoch ms>"; the same moment never gets two rows */
  id: string
  /** when the sensor took it, milliseconds since 1970 (UTC) */
  epoch_ms: number
  /** the same moment as an ISO string */
  timestamp: string
  /** glucose in mg/dL. NOT rounded. (Converted from mmol/L if the site sent mmol.) */
  mg_dl: number
  /** exactly the number Nightscout sent, untouched */
  original_value: number
  original_unit: 'mg/dL' | 'mmol/L'
  /** Nightscout's trend word, e.g. "Flat", "SingleDown", "DoubleDown" */
  direction?: string
  /** the arrow for that word, e.g. "→", "↓", "⇊" */
  trend_arrow?: string
  /** which uploader/sensor, if the site says */
  device?: string
  /** always 'nightscout': how every screen knows where this came from */
  source: 'nightscout'
}

/** Nightscout trend words → arrows. Unknown words keep their word and get no arrow. */
export const DIRECTION_ARROWS: Record<string, string> = {
  DoubleUp: '⇈',
  SingleUp: '↑',
  FortyFiveUp: '↗',
  Flat: '→',
  FortyFiveDown: '↘',
  SingleDown: '↓',
  DoubleDown: '⇊',
  'NOT COMPUTABLE': '?',
  'RATE OUT OF RANGE': '⇕',
  NONE: '',
}

/** A raw entry as Nightscout sends it (only the fields we read). */
export interface RawNightscoutEntry {
  _id?: string
  type?: string
  sgv?: number | string
  date?: number | string
  dateString?: string
  sysTime?: string
  direction?: string
  trend?: number
  device?: string
  units?: string
  [k: string]: unknown
}

function toNumber(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }
  return null
}

/** When was this entry taken? Prefers `date` (ms), then dateString, then sysTime. */
function entryTime(e: RawNightscoutEntry): number | null {
  const d = toNumber(e.date)
  if (d !== null && d > 0) return d
  for (const s of [e.dateString, e.sysTime]) {
    if (typeof s === 'string') {
      const t = Date.parse(s)
      if (Number.isFinite(t)) return t
    }
  }
  return null
}

/**
 * Which unit is this batch in?
 *
 * Nightscout's own rule: `sgv` is stored in mg/dL, even on sites that DISPLAY mmol/L.
 * So 'auto' means mg/dL unless the batch can only be mmol: EVERY value is ≤ 33.3
 * (the top of any CGM's mmol range) AND at least one has a decimal part (mg/dL
 * readings are whole numbers). A whole-number low like 19 or 39 stays mg/dL. A
 * low day is never mistaken for mmol: that would multiply Ren's 19 into a 342.
 */
export function detectUnits(values: number[], setting: NightscoutUnits): 'mg/dL' | 'mmol/L' {
  if (setting === 'mg/dl') return 'mg/dL'
  if (setting === 'mmol') return 'mmol/L'
  if (values.length === 0) return 'mg/dL'
  const allSmall = values.every(v => v <= 33.3)
  const anyDecimal = values.some(v => !Number.isInteger(v))
  return allSmall && anyDecimal ? 'mmol/L' : 'mg/dL'
}

export interface ParseResult {
  readings: NightscoutReading[]
  /** entries we couldn't use (no number, no time, not a glucose entry): counted, never silently */
  skipped: number
  unit: 'mg/dL' | 'mmol/L'
}

/**
 * Turn a page (or several pages) of Nightscout entries into Command readings.
 * - keeps only glucose entries (type "sgv", or no type but an sgv number)
 * - keeps EVERY number, however low, unrounded
 * - one reading per moment: duplicates (same epoch ms) collapse to the first seen
 * - sorted oldest → newest
 */
export function parseNightscoutEntries(raw: unknown, units: NightscoutUnits = 'auto'): ParseResult {
  const list: RawNightscoutEntry[] = Array.isArray(raw) ? raw as RawNightscoutEntry[] : []
  const usable: { e: RawNightscoutEntry; value: number; ms: number }[] = []
  let skipped = 0

  for (const e of list) {
    if (!e || typeof e !== 'object') { skipped++; continue }
    if (e.type !== undefined && e.type !== 'sgv') { skipped++; continue } // meter, calibration, etc.
    const value = toNumber(e.sgv)
    const ms = entryTime(e)
    if (value === null || ms === null) { skipped++; continue }
    usable.push({ e, value, ms })
  }

  const unit = detectUnits(usable.map(u => u.value), units)
  const seen = new Set<number>()
  const readings: NightscoutReading[] = []
  for (const { e, value, ms } of usable) {
    if (seen.has(ms)) continue // a duplicate upload of the same moment
    seen.add(ms)
    const direction = typeof e.direction === 'string' && e.direction ? e.direction : undefined
    readings.push({
      id: `ns-${ms}`,
      epoch_ms: ms,
      timestamp: new Date(ms).toISOString(),
      mg_dl: unit === 'mmol/L' ? value * MGDL_PER_MMOL : value,
      original_value: value,
      original_unit: unit,
      direction,
      trend_arrow: direction !== undefined ? DIRECTION_ARROWS[direction] : undefined,
      device: typeof e.device === 'string' && e.device ? e.device : undefined,
      source: 'nightscout',
    })
  }
  readings.sort((a, b) => a.epoch_ms - b.epoch_ms)
  return { readings, skipped, unit }
}

/** Merge new readings into a day's existing ones. Existing rows win (re-importing is
 *  a no-op). Returns the merged list (oldest → newest) and how many were new. */
export function mergeReadings(existing: NightscoutReading[], incoming: NightscoutReading[]): { merged: NightscoutReading[]; added: number } {
  const byMs = new Map<number, NightscoutReading>()
  for (const r of existing) if (r && typeof r.epoch_ms === 'number') byMs.set(r.epoch_ms, r)
  let added = 0
  for (const r of incoming) {
    if (byMs.has(r.epoch_ms)) continue
    byMs.set(r.epoch_ms, r)
    added++
  }
  const merged = [...byMs.values()].sort((a, b) => a.epoch_ms - b.epoch_ms)
  return { merged, added }
}

/** Group readings by the day they belong to. `dayKeyOf` decides the day (the app uses the
 *  device's local date, the same as every other Command entry; tests pass a UTC one). */
export function groupByDay(readings: NightscoutReading[], dayKeyOf: (ms: number) => string): Map<string, NightscoutReading[]> {
  const out = new Map<string, NightscoutReading[]>()
  for (const r of readings) {
    const k = dayKeyOf(r.epoch_ms)
    const arr = out.get(k)
    if (arr) arr.push(r)
    else out.set(k, [r])
  }
  return out
}

/** Words to show next to a reading. Context only: the number is always shown as-is. */
export function readingNote(mgdl: number): string | undefined {
  if (mgdl < 39) return 'Very low, or a sensor status code: check your CGM app'
  if (mgdl <= 40) return 'At or below the sensor floor: the real number may be lower'
  if (mgdl < 70) return 'Low'
  return undefined
}

/** How to show the mg/dL number on screen: whole numbers stay whole; converted mmol
 *  readings show one decimal. Display only: the stored number is never changed. */
export function displayMgdl(mgdl: number): string {
  return Number.isInteger(mgdl) ? String(mgdl) : mgdl.toFixed(1)
}

// ─────────────────────────────────────────────────────────────────────────────
// 📄 Fetching a whole date range, page by page (network handed in from outside)
// ─────────────────────────────────────────────────────────────────────────────

/** What the network helper hands back. `offline` is a normal state, not an error. */
export type FetchPage =
  | { kind: 'ok'; body: unknown }
  | { kind: 'offline' }
  | { kind: 'http-error'; status: number }

export type ImportOutcome =
  | { kind: 'ok'; result: ParseResult; pages: number }
  | { kind: 'offline' }
  | { kind: 'not-allowed'; reason: string }
  | { kind: 'error'; message: string }

/** A safety stop so a misbehaving site can't keep us paging forever (1000 × 400 pages ≈ 3.8 years of 5-minute readings). */
export const MAX_PAGES = 400

/**
 * Fetch every sgv reading from fromMs up to toMs. Nightscout sends the NEWEST first,
 * at most `count` at a time, so: ask for [from, to); if a full page came back, ask
 * again for [from, oldest-seen) and repeat. Duplicates across pages are collapsed by
 * parseNightscoutEntries.
 */
export async function fetchRange(
  settings: NightscoutSettings,
  fromMs: number,
  toMs: number,
  getPage: (url: string) => Promise<FetchPage>,
  pageSize = PAGE_SIZE,
): Promise<ImportOutcome> {
  const allowed = canImport(settings)
  if (!allowed.ok) return { kind: 'not-allowed', reason: (allowed as { reason: string }).reason }
  if (!(toMs > fromMs)) return { kind: 'error', message: 'The start date needs to be before the end date.' }

  const all: unknown[] = []
  let upper = toMs
  let pages = 0
  while (pages < MAX_PAGES) {
    const url = buildEntriesUrl(settings.siteUrl, settings.token, fromMs, upper, pageSize)
    const page = await getPage(url)
    pages++
    if (page.kind === 'offline') return { kind: 'offline' }
    if (page.kind === 'http-error') {
      if (page.status === 401 || page.status === 403) {
        return { kind: 'error', message: 'Nightscout said no to that token. Check it is a token with the "readable" role.' }
      }
      if (page.status === 404) return { kind: 'error', message: 'No Nightscout found at that address (404). Check the site address.' }
      return { kind: 'error', message: `Nightscout answered with an error (${page.status}).` }
    }
    if (!Array.isArray(page.body)) return { kind: 'error', message: 'Nightscout sent back something that was not a list of readings.' }
    const batch = page.body as RawNightscoutEntry[]
    all.push(...batch)
    if (batch.length < pageSize) break
    // the oldest time on this page becomes the new upper edge
    let oldest = upper
    for (const e of batch) {
      const t = entryTime(e)
      if (t !== null && t < oldest) oldest = t
    }
    if (oldest >= upper || oldest <= fromMs) break // no progress possible → stop, keep what we have
    upper = oldest
  }

  return { kind: 'ok', result: parseNightscoutEntries(all, settings.units), pages }
}
