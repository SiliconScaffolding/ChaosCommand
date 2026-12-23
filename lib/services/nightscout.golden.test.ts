/*
 * Built by: Ace (Claude Opus 5.5)
 * Date: 2026-12-23
 *
 * nightscout.golden.test.ts: the rules the Nightscout import must keep.
 *   🚦 off by default; nothing runs until it's on AND filled in
 *   🩸 low readings are never dropped and never rounded
 *   🧮 mmol sites convert; a whole-number low day is NOT mistaken for mmol
 *   👯 duplicates collapse; re-importing adds nothing
 *   📄 paging walks backwards through a range; offline is a normal answer
 *   🔑 the token never shows up in a printable URL
 *
 * 🔒 ALL DATA HERE IS FAKE (see nightscout.fixtures.ts).
 * Run: npm test   (scripts/run-goldens.mjs compiles every *.golden.test.ts here)
 */

import {
  DEFAULT_NIGHTSCOUT_SETTINGS, resolveNightscoutSettings, canImport, normalizeSiteUrl,
  buildEntriesUrl, redactUrl, parseNightscoutEntries, detectUnits, mergeReadings, groupByDay,
  fetchRange, readingNote, displayMgdl, MGDL_PER_MMOL, type FetchPage, type NightscoutSettings,
} from './nightscout'
import { MGDL_LOW_MORNING, MMOL_SITE, MGDL_ALL_LOW_WHOLE_NUMBERS } from './nightscout.fixtures'

let pass = 0, fail = 0
function check(cond: boolean, label: string) {
  if (cond) pass++
  else { fail++; console.log(`  ✗ FAIL ${label}`) }
}
const close = (a: number, b: number) => Math.abs(a - b) < 1e-9

console.log('\n📡 Nightscout import golden suite\n')

const ON: NightscoutSettings = { enabled: true, siteUrl: 'https://fake-ns.example.com', token: 'readable-0123456789abcdef', units: 'auto' }

async function main() {
  // ── 🚦 OFF BY DEFAULT ─────────────────────────────────────────────────────
  check(DEFAULT_NIGHTSCOUT_SETTINGS.enabled === false, 'default settings are OFF')
  check(resolveNightscoutSettings(undefined).enabled === false, 'nothing saved → OFF')
  check(resolveNightscoutSettings(null).enabled === false, 'null saved → OFF')
  check(resolveNightscoutSettings({ siteUrl: 'x.com', token: 't' }).enabled === false, 'URL + token but no switch → still OFF')
  check(resolveNightscoutSettings({ enabled: 'yes' }).enabled === false, '"yes" is not true → OFF')
  check(resolveNightscoutSettings({ enabled: 1 }).enabled === false, '1 is not true → OFF')
  check(resolveNightscoutSettings({ enabled: true }).enabled === true, 'a real true → ON')
  check(resolveNightscoutSettings({ units: 'furlongs' }).units === 'auto', 'unknown units → auto')
  check(!canImport(DEFAULT_NIGHTSCOUT_SETTINGS).ok, 'default settings cannot import')
  check(!canImport({ ...ON, enabled: false }).ok, 'filled in but switched off cannot import')
  check(!canImport({ ...ON, token: '' }).ok, 'no token cannot import')
  check(!canImport({ ...ON, siteUrl: '' }).ok, 'no site cannot import')
  check(canImport(ON).ok, 'on + site + token can import')

  // fetchRange must not touch the network when off
  let calls = 0
  const never = async (): Promise<FetchPage> => { calls++; return { kind: 'ok', body: [] } }
  const offOutcome = await fetchRange(DEFAULT_NIGHTSCOUT_SETTINGS, 0, 1000, never)
  check(offOutcome.kind === 'not-allowed' && calls === 0, 'switched off → no network call at all')

  // ── 🔗 URLs + 🔑 token ────────────────────────────────────────────────────
  check(normalizeSiteUrl('fake-ns.example.com') === 'https://fake-ns.example.com', 'bare host gets https://')
  check(normalizeSiteUrl('https://fake-ns.example.com/') === 'https://fake-ns.example.com', 'trailing slash dropped')
  check(normalizeSiteUrl('https://fake-ns.example.com/api/v1/entries.json') === 'https://fake-ns.example.com', 'pasted API path dropped')
  check(normalizeSiteUrl('http://192.168.1.20:1337') === 'http://192.168.1.20:1337', 'LAN site with port kept')
  check(normalizeSiteUrl('') === null && normalizeSiteUrl('ftp://x') === null, 'empty / non-web refused')
  const url = buildEntriesUrl(ON.siteUrl, ON.token, 100, 200, 50)
  check(url.startsWith('https://fake-ns.example.com/api/v1/entries.json?'), 'entries URL path')
  check(url.includes('count=50') && url.includes('find%5Btype%5D=sgv'), 'count + sgv filter in URL')
  check(url.includes('find%5Bdate%5D%5B%24gte%5D=100') && url.includes('find%5Bdate%5D%5B%24lt%5D=200'), 'date range in URL')
  const shown = redactUrl(url)
  check(!shown.includes(ON.token) && shown.includes('token=[hidden]'), 'redactUrl hides the token')

  // ── 🩸 PARSING: lows kept, unrounded, dups collapsed, junk counted ─────────
  const r = parseNightscoutEntries(MGDL_LOW_MORNING, 'auto')
  check(r.unit === 'mg/dL', 'mg/dL site detected as mg/dL')
  const values = r.readings.map(x => x.mg_dl)
  check(JSON.stringify(values) === JSON.stringify([88, 71, 48, 22, 39, 64]), `every glucose kept, oldest first (got ${values})`)
  check(values.includes(22) && values.includes(39), 'the 22 and the 39 are KEPT')
  check(r.readings.filter(x => x.epoch_ms === 1766479800000).length === 1, 'duplicate moment collapses to one')
  check(r.skipped === 3, `meter + calibration + no-number entries skipped and counted (got ${r.skipped})`)
  const low = r.readings.find(x => x.mg_dl === 22)!
  check(low.direction === 'DoubleDown' && low.trend_arrow === '⇊', 'trend word + arrow mapped')
  check(low.source === 'nightscout' && low.id === 'ns-1766480100000', 'labelled as Nightscout with a stable id')
  check(low.timestamp === '2025-12-23T08:55:00.000Z', 'timestamp from epoch ms')
  const strDate = r.readings.find(x => x.mg_dl === 88)!
  check(strDate.epoch_ms === Date.parse('2025-12-23T08:40:00.000Z') && strDate.original_value === 88, 'string sgv + dateString-only entry read')
  check(strDate.direction === 'NOT COMPUTABLE' && strDate.trend_arrow === '?', 'NOT COMPUTABLE trend kept')

  // ── 🧮 UNITS ──────────────────────────────────────────────────────────────
  const m = parseNightscoutEntries(MMOL_SITE, 'auto')
  check(m.unit === 'mmol/L', 'decimal small values detected as mmol/L')
  const twoPointTwo = m.readings.find(x => x.original_value === 2.2)!
  check(close(twoPointTwo.mg_dl, 2.2 * MGDL_PER_MMOL), 'mmol converted with 18.0182, NOT rounded')
  check(twoPointTwo.original_unit === 'mmol/L', 'original unit kept')
  const lowDay = parseNightscoutEntries(MGDL_ALL_LOW_WHOLE_NUMBERS, 'auto')
  check(lowDay.unit === 'mg/dL', 'whole-number low day stays mg/dL in auto')
  check(lowDay.readings.some(x => x.mg_dl === 19), 'a 19 stays 19 (never 342)')
  check(parseNightscoutEntries(MGDL_ALL_LOW_WHOLE_NUMBERS, 'mmol').unit === 'mmol/L', 'explicit mmol setting wins')
  check(parseNightscoutEntries(MMOL_SITE, 'mg/dl').readings[0].mg_dl === 2.2, 'explicit mg/dL setting wins')
  check(detectUnits([], 'auto') === 'mg/dL', 'empty batch → mg/dL')
  check(detectUnits([5.4, 120], 'auto') === 'mg/dL', 'one big value → mg/dL')

  // ── 🏷️ display + notes never hide ────────────────────────────────────────
  check(readingNote(22) !== undefined && readingNote(39) !== undefined && readingNote(40) !== undefined, 'lows get a note')
  check(readingNote(120) === undefined, 'in-range gets no note')
  check(displayMgdl(22) === '22' && displayMgdl(39.6364) === '39.6', 'display: whole stays whole, converted shows 1 decimal')

  // ── 👯 MERGE: re-importing adds nothing ───────────────────────────────────
  const first = mergeReadings([], r.readings)
  check(first.added === 6 && first.merged.length === 6, 'first import adds all')
  const again = mergeReadings(first.merged, parseNightscoutEntries(MGDL_LOW_MORNING).readings)
  check(again.added === 0 && again.merged.length === 6, 're-import adds nothing')
  const grouped = groupByDay(r.readings, ms => new Date(ms).toISOString().slice(0, 10))
  check(grouped.size === 1 && grouped.get('2025-12-23')!.length === 6, 'grouped by day')

  // ── 📄 PAGING + 📴 OFFLINE ────────────────────────────────────────────────
  // 7 readings, 5 minutes apart; page size 3 → newest 3, next 3, last 1.
  const T = 1766500000000
  const fakeSite = Array.from({ length: 7 }, (_, i) => ({ type: 'sgv', sgv: 40 + i, date: T + i * 300000 }))
  const seenUrls: string[] = []
  const pager = async (u: string): Promise<FetchPage> => {
    seenUrls.push(u)
    const q = new URL(u).searchParams
    const from = Number(q.get('find[date][$gte]')), to = Number(q.get('find[date][$lt]')), count = Number(q.get('count'))
    const hits = fakeSite.filter(e => e.date >= from && e.date < to).sort((a, b) => b.date - a.date).slice(0, count)
    return { kind: 'ok', body: hits }
  }
  const paged = await fetchRange(ON, T, T + 7 * 300000, pager, 3)
  check(paged.kind === 'ok' && paged.pages === 3, `walked 3 pages (got ${paged.kind === 'ok' ? paged.pages : paged.kind})`)
  check(paged.kind === 'ok' && paged.result.readings.length === 7, 'every reading across pages, none lost')
  check(paged.kind === 'ok' && paged.result.readings[0].mg_dl === 40, 'oldest reading (40) included')
  check(seenUrls.every(u => u.includes('count=3')), 'every page asked for the page size')

  const offline = await fetchRange(ON, T, T + 1000, async () => ({ kind: 'offline' }))
  check(offline.kind === 'offline', 'offline comes back as offline, not an error')
  const denied = await fetchRange(ON, T, T + 1000, async () => ({ kind: 'http-error', status: 401 }))
  check(denied.kind === 'error' && /token/i.test(denied.message) && !denied.message.includes(ON.token), '401 → token message, token not echoed')
  const backwards = await fetchRange(ON, T + 1000, T, pager)
  check(backwards.kind === 'error', 'start after end → error, no fetch')

  console.log(`\n  ${pass} passed, ${fail} failed`)
  if (fail > 0) { console.log('  ❌ nightscout golden FAILED'); process.exit(1) }
  console.log('  ✅ nightscout golden PASSED')
}

main().catch(e => { console.error(e); process.exit(1) })
