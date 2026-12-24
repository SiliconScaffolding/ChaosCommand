/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 🧪 Golden suite for CGM import (lib/glucose).
 * Runs as if the device is in Denver (America/Denver), where UTC is 7 hours ahead in
 * winter, so an evening reading is already "tomorrow" in UTC.
 * ALL READINGS HERE ARE MADE UP. No real person's data. Run: npm test
 */
process.env.TZ = 'America/Denver' // before any date is made

import { deflateRawSync } from 'node:zlib'
import { parseGlucoseFile, parseGlucoseText, parseNightscoutEntries } from '../glucose/parsers'
import { groupByDay, mergeDay, combineDayContents, summarize } from '../glucose/merge'
import { readTimestamp, excelSerialToLocal, detectDayOrder, mmolToMgdl } from '../glucose/time'
import { checkSiteAddress, entriesUrl, fetchNightscout, type Fetcher } from '../glucose/nightscout'
import type { ParseError, ParseOutcome, ParseResult, StoredReading } from '../glucose/types'

let pass = 0, fail = 0
function check(cond: boolean, label: string) {
  if (cond) { pass++; console.log(`  ✓ ${label}`) }
  else { fail++; console.log(`  ✗ FAIL: ${label}`) }
}
const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
/** The message of a failed parse ('' if it succeeded). */
const msg = (o: ParseOutcome | { ok: boolean }) => (o.ok ? '' : (o as ParseError).message)
function ok(o: ParseOutcome, label: string): ParseResult {
  if (!o.ok) { fail++; console.log(`  ✗ FAIL: ${label}: ${msg(o)}`); return { ok: true, source: 'dexcom', label: '', readings: [], skipped: {}, convertedFromMmol: false } }
  return o as ParseResult
}

async function main() {
  // ── time ──────────────────────────────────────────────────────────────────
  console.log('\n🕰️ timestamps')
  check(eq(readTimestamp('2026-12-24T23:59:00'), { day: '2026-12-24', minute: 1439 }), 'wall clock 23:59 stays on Dec 24 (UTC would say Dec 25)')
  check(eq(readTimestamp('2026-12-24 00:00:30'), { day: '2026-12-24', minute: 0 }), 'seconds are dropped, midnight is minute 0')
  check(eq(readTimestamp('12-24-2026 9:41 PM'), { day: '2026-12-24', minute: 21 * 60 + 41 }), '12-hour clock with PM')
  check(eq(readTimestamp('12-24-2026 12:05 AM'), { day: '2026-12-24', minute: 5 }), '12:05 AM is just after midnight')
  check(eq(readTimestamp('24.12.2026 06:00', 'dmy'), { day: '2026-12-24', minute: 360 }), 'day-first dotted date')
  check(eq(readTimestamp('2026-12-25T06:30:00Z'), { day: '2026-12-24', minute: 23 * 60 + 30 }), 'a UTC instant lands on the Denver day')
  check(readTimestamp('soup') === null && readTimestamp('') === null, 'not a timestamp → null, not a guess')
  check(detectDayOrder(['03-04-2026 10:00', '13-04-2026 10:00']) === 'dmy', 'a first number over 12 means day-first')
  check(detectDayOrder(['03-04-2026 10:00', '04-13-2026 10:00']) === 'mdy', 'a second number over 12 means month-first')
  check(detectDayOrder(['03-04-2026 10:00']) === 'mdy', "can't tell → month-first (US LibreView)")
  check(eq(excelSerialToLocal(46015.5), { day: '2025-12-24', minute: 720 }), 'Excel serial 46015.5 = 2025-12-24 noon')
  check(eq(excelSerialToLocal(46015.999999), { day: '2025-12-25', minute: 0 }), 'an Excel time that rounds up to midnight rolls into the next day')
  check(mmolToMgdl(5.5) === 99 && mmolToMgdl(2.2) === 40 && mmolToMgdl(1.1) === 20 && mmolToMgdl(10) === 180, 'mmol/L → mg/dL (×18.0182, rounded)')

  // ── Dexcom Clarity ─────────────────────────────────────────────────────────
  console.log('\n🟩 Dexcom Clarity')
  const clarity = [
    'Index,Timestamp (YYYY-MM-DDThh:mm:ss),Event Type,Event Subtype,Patient Info,Device Info,Source Device ID,Glucose Value (mg/dL),Insulin Value (u),Carb Value (grams),Duration (hh:mm:ss),Glucose Rate of Change (mg/dL/min),Transmitter Time (Long Integer),Transmitter ID',
    '1,,FirstName,,Testy,,,,,,,,,',
    '2,,LastName,,McTestface,,,,,,,,,',
    '3,,Device,,,G7 Mobile App,Android G7,,,,,,,',
    '4,,Alert,Low,,,iOS G7,55,,,,,,',
    '5,,Alert,High,,,iOS G7,250,,,,,,',
    '6,2026-12-24T23:50:00,EGV,,,,Android G7,85,,,,,123,ABCDEF',
    '7,2026-12-24T23:55:00,EGV,,,,Android G7,Low,,,,,124,ABCDEF',
    '8,2026-12-25T00:00:00,EGV,,,,Android G7,19,,,,,125,ABCDEF',
    '9,2026-12-25T00:05:00,EGV,,,,Android G7,High,,,,,126,ABCDEF',
    '10,2026-12-25T00:07:00,Calibration,,,,Android G7,92,,,,,127,ABCDEF',
    '11,2026-12-25T00:08:00,Insulin,Fast-Acting,,,Android G7,,2.5,,,,,',
  ].join('\r\n')
  const c = ok(parseGlucoseText(clarity), 'Clarity mg/dL')
  check(c.source === 'dexcom' && c.readings.length === 4, 'Clarity: 4 sensor readings, metadata/alert rows ignored')
  const cd = groupByDay(c.readings)
  check(eq(cd.get('2026-12-24'), [[1430, 85], [1435, 40, 'lo']]), '"Low" → [minute, 40, "lo"], on the right side of midnight')
  check(eq(cd.get('2026-12-25'), [[0, 19], [5, 400, 'hi']]), '19 stays 19 (no plausibility filter); "High" → [minute, 400, "hi"]')
  check(c.skipped['fingersticks and calibrations (not from the sensor)'] === 1, 'calibration counted as skipped, not imported')
  check(c.skipped['insulin, food, notes and other rows'] === 1, 'insulin row counted as skipped')

  const clarityMmol = [
    'Index,Timestamp (YYYY-MM-DDThh:mm:ss),Event Type,Event Subtype,Patient Info,Device Info,Source Device ID,Glucose Value (mmol/L)',
    '1,2026-06-01T08:00:00,EGV,,,,G7,5.5',
    '2,2026-06-01T08:05:00,EGV,,,,G7,Low',
    '3,2026-06-01T08:10:00,EGV,,,,G7,1.1',
  ].join('\n')
  const cm = ok(parseGlucoseText(clarityMmol), 'Clarity mmol')
  check(cm.convertedFromMmol && eq(groupByDay(cm.readings).get('2026-06-01'), [[480, 99], [485, 40, 'lo'], [490, 20]]), 'Clarity mmol/L converted; Low still 40 lo')

  const claritySemi = [
    'Index;Zeitstempel (JJJJ-MM-TTThh:mm:ss);Ereignistyp;Ereignisuntertyp;Patienteninfo;Geräteinfo;Quellgeräte-ID;Glukosewert (mmol/L)',
    '1;2026-06-01T08:00:00;EGV;;;;G6;5,5',
    '2;2026-06-01T08:05:00;EGV;;;;G6;Niedrig',
  ].join('\n')
  const cs = ok(parseGlucoseText(claritySemi), 'Clarity German/semicolon')
  check(eq(groupByDay(cs.readings).get('2026-06-01'), [[480, 99], [485, 40, 'lo']]), 'semicolon export with decimal commas and "Niedrig" (German Low)')

  // ── LibreView ──────────────────────────────────────────────────────────────
  console.log('\n🟨 LibreView')
  const libre = [
    'Glucose Data,Generated on,12-26-2026 10:00 UTC,Generated by,Testy McTestface',
    'Device,Serial Number,Device Timestamp,Record Type,Historic Glucose mg/dL,Scan Glucose mg/dL,Non-numeric Rapid-Acting Insulin,Rapid-Acting Insulin (units),Non-numeric Food,Carbohydrates (grams),Carbohydrates (servings),Non-numeric Long-Acting Insulin,Long-Acting Insulin Value (units),Notes,Strip Glucose mg/dL,Ketone mmol/L,Meal Insulin (units),Correction Insulin (units),User Change Insulin (units)',
    'FreeStyle Libre 3,TEST-0001,12-24-2026 23:58,0,LO,,,,,,,,,,,,,,',
    'FreeStyle Libre 3,TEST-0001,12-25-2026 00:13,0,112,,,,,,,,,,,,,,',
    'FreeStyle Libre 3,TEST-0001,12-25-2026 00:20,1,,HI,,,,,,,,,,,,,',
    'FreeStyle Libre 3,TEST-0001,12-25-2026 00:30,2,,,,,,,,,,,88,,,,',
    'FreeStyle Libre 3,TEST-0001,12-25-2026 00:31,6,,,,,,,,,,"sweaty, shaky",,,,,',
  ].join('\n')
  const l = ok(parseGlucoseText(libre), 'LibreView')
  const ld = groupByDay(l.readings)
  check(l.source === 'libre' && l.readings.length === 3, 'LibreView: metadata line skipped, historic + scan read')
  check(eq(ld.get('2026-12-24'), [[1438, 40, 'lo']]), 'Libre "LO" → [minute, 40, "lo"], Dec 24 23:58')
  check(eq(ld.get('2026-12-25'), [[13, 112], [20, 500, 'hi']]), 'Libre "HI" → 500 hi (Libre ceiling); scan reading kept')
  check(l.skipped['fingersticks and calibrations (not from the sensor)'] === 1 && l.skipped['insulin, food, notes and other rows'] === 1, 'strip glucose and notes skipped, counted')

  const libreDmyMmol = [
    'Patient report',
    'Glucose Data,Generated on,26-12-2026 10:00 UTC,Generated by,Testy',
    'Device,Serial Number,Device Timestamp,Record Type,Historic Glucose mmol/L,Scan Glucose mmol/L',
    'FreeStyle Libre 2,TEST-0002,13-03-2026 07:00,0,5.5,',
    'FreeStyle Libre 2,TEST-0002,01-04-2026 07:15,0,1.1,',
  ].join('\n')
  const l2 = ok(parseGlucoseText(libreDmyMmol), 'LibreView dmy mmol')
  const l2d = groupByDay(l2.readings)
  check(eq(l2d.get('2026-03-13'), [[420, 99]]) && eq(l2d.get('2026-04-01'), [[435, 20]]), 'day-first Libre export: 01-04 is 1 April; mmol converted')

  // ── xDrip+ ─────────────────────────────────────────────────────────────────
  console.log('\n🟦 xDrip+ (SiDiary CSV)')
  const xdrip = [
    'DAY;TIME;UDT_CGMS;BG_LEVEL;CH_GR;BOLUS;REMARK',
    '24.12.2026;23:57;77;;;;',
    '25.12.2026;00:02;19;;;;',
    '25.12.2026;00:04;;81;;;',
    '25.12.2026;00:10;;;30;4;dinner',
  ].join('\n')
  const x = ok(parseGlucoseText(xdrip), 'xDrip')
  const xd = groupByDay(x.readings)
  check(x.source === 'xdrip' && eq(xd.get('2026-12-24'), [[1437, 77]]) && eq(xd.get('2026-12-25'), [[2, 19]]), 'xDrip: day-first dates, sensor column only')
  check(x.skipped['fingersticks and calibrations (not from the sensor)'] === 1 && x.skipped['insulin, food, notes and other rows'] === 1, 'xDrip calibration + treatment rows skipped')

  // ── Tidepool JSON ──────────────────────────────────────────────────────────
  console.log('\n🟪 Tidepool')
  const tpJson = JSON.stringify([
    { type: 'cbg', units: 'mmol/L', value: 5.5, time: '2026-12-25T06:55:00.000Z', timezoneOffset: -420, deviceTime: '2030-01-01T00:00:00' },
    { type: 'cbg', units: 'mg/dL', value: 19, time: '2026-12-25T07:05:00.000Z', timezoneOffset: -420 },
    { type: 'cbg', value: 2.2, time: '2026-12-25T07:10:00.000Z', timezoneOffset: -420 },
    { type: 'smbg', units: 'mg/dL', value: 90, time: '2026-12-25T07:11:00.000Z' },
    { type: 'basal', rate: 0.5, time: '2026-12-25T07:00:00.000Z' },
  ])
  const tj = ok(parseGlucoseText(tpJson), 'Tidepool JSON')
  const tjd = groupByDay(tj.readings)
  check(eq(tjd.get('2026-12-24'), [[1435, 99]]), 'Tidepool: time + timezoneOffset → 23:55 Dec 24 (wrong device clock ignored); mmol converted')
  check(eq(tjd.get('2026-12-25'), [[5, 19], [10, 40]]), 'Tidepool: mg/dL kept as-is; unlabelled units treated as mmol/L')
  check(tj.skipped['fingersticks and calibrations (not from the sensor)'] === 1, 'Tidepool smbg skipped as a fingerstick')

  const tpCsv = [
    'Zulu Time,Local Time,Device Time,Tidepool Data Type,Value,Units,Timezone Offset',
    '2026-12-25T06:50:00Z,2026-12-24 23:50:00,2026-12-24 23:50:00,cbg,101,mg/dL,-420',
    '2026-12-25T07:00:00Z,2026-12-25 00:00:00,2026-12-25 00:00:00,cbg,6.0,mmol/L,-420',
  ].join('\n')
  const tc = ok(parseGlucoseText(tpCsv), 'Tidepool CSV')
  check(eq(groupByDay(tc.readings).get('2026-12-24'), [[1430, 101]]) && eq(groupByDay(tc.readings).get('2026-12-25'), [[0, 108]]), 'Tidepool CGM sheet saved as CSV: Local Time used')

  // A synthetic Tidepool .xlsx, built by hand (deflated, like the real thing).
  const xlsx = makeZip({
    'xl/workbook.xml': '<workbook><sheets><sheet name="Basal" sheetId="1" r:id="rId1"/><sheet name="CGM" sheetId="2" r:id="rId2"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>',
    'xl/sharedStrings.xml': '<sst><si><t>Local Time</t></si><si><t>Tidepool Data Type</t></si><si><t>Value</t></si><si><t>Units</t></si><si><t>cbg</t></si><si><t>mg/dL</t></si><si><r><t>Zulu</t></r><r><t> Time</t></r></si></sst>',
    'xl/worksheets/sheet1.xml': '<worksheet><sheetData/></worksheet>',
    'xl/worksheets/sheet2.xml': '<worksheet><sheetData>' +
      '<row r="1"><c r="A1" t="s"><v>6</v></c><c r="B1" t="s"><v>0</v></c><c r="D1" t="s"><v>1</v></c><c r="E1" t="s"><v>2</v></c><c r="F1" t="s"><v>3</v></c></row>' +
      // 46380.9965277 ≈ 2026-12-24 23:55; 46381.0034722 ≈ 2026-12-25 00:05
      '<row r="2"><c r="A2"><v>46381.29</v></c><c r="B2" s="1"><v>46380.996527777778</v></c><c r="D2" t="s"><v>4</v></c><c r="E2"><v>19</v></c><c r="F2" t="s"><v>5</v></c></row>' +
      '<row r="3"><c r="A3"><v>46381.3</v></c><c r="B3" s="1"><v>46381.003472222222</v></c><c r="D3" t="s"><v>4</v></c><c r="E3"><v>145</v></c><c r="F3" t="s"><v>5</v></c></row>' +
      '</sheetData></worksheet>',
  })
  const tx = ok(await parseGlucoseFile(xlsx), 'Tidepool xlsx')
  check(tx.source === 'tidepool' && eq(groupByDay(tx.readings).get('2026-12-24'), [[1435, 19]]) && eq(groupByDay(tx.readings).get('2026-12-25'), [[5, 145]]), 'Tidepool .xlsx: CGM sheet found, Excel times read as local, 19 kept')

  const xdripZip = makeZip({ 'export20261225-000000.csv': xdrip })
  const xz = ok(await parseGlucoseFile(xdripZip), 'xDrip zip')
  check(xz.source === 'xdrip' && xz.readings.length === 2, "xDrip's zipped export opens without unzipping first")

  // ── Nightscout ─────────────────────────────────────────────────────────────
  console.log('\n🌙 Nightscout')
  const at = (iso: string) => Date.parse(iso)
  const ns = [
    { type: 'sgv', sgv: 90, date: at('2026-12-25T06:59:00Z') },   // 23:59 Dec 24 in Denver
    { type: 'sgv', sgv: 19, date: at('2026-12-25T07:01:30Z') },   // 00:01 Dec 25
    { type: 'mbg', mbg: 88, date: at('2026-12-25T07:02:00Z') },
    { type: 'sgv', sgv: 101, dateString: '2026-12-25T07:06:00.000Z' },
  ]
  const n = ok(parseGlucoseText(JSON.stringify(ns)), 'Nightscout JSON')
  const nd = groupByDay(n.readings)
  check(n.source === 'nightscout' && eq(nd.get('2026-12-24'), [[1439, 90]]) && eq(nd.get('2026-12-25'), [[1, 19], [6, 101]]), 'Nightscout epoch → Denver local day/minute; dateString fallback works')
  check(n.skipped['fingersticks and calibrations (not from the sensor)'] === 1, 'Nightscout meter (mbg) entry skipped')
  const nNY = ok(parseNightscoutEntries([{ type: 'sgv', sgv: 90, date: at('2026-12-25T06:59:00Z') }], { timeZone: 'America/New_York' }), 'NS NY')
  check(eq(nNY.readings[0], { day: '2026-12-25', minute: 119, mgdl: 90 }), 'an explicit time zone is honored (New York: 01:59 Dec 25)')

  console.log('\n⏰ the nights the clocks change (Denver)')
  const spring = ok(parseNightscoutEntries([
    { sgv: 70, date: at('2026-03-08T08:55:00Z') }, // 01:55 MST
    { sgv: 71, date: at('2026-03-08T09:00:00Z') }, // 03:00 MDT (2 am never happens)
  ]), 'spring')
  check(eq(groupByDay(spring.readings).get('2026-03-08'), [[115, 70], [180, 71]]), 'spring forward: 01:55 then 03:00, nothing lost')
  const fall = ok(parseNightscoutEntries([
    { sgv: 60, date: at('2026-11-01T07:30:00Z') }, // 01:30 MDT
    { sgv: 61, date: at('2026-11-01T08:30:00Z') }, // 01:30 MST, the second time round
    { sgv: 62, date: at('2026-11-01T09:00:00Z') }, // 02:00 MST
  ]), 'fall')
  check(eq(groupByDay(fall.readings).get('2026-11-01'), [[90, 60], [120, 62]]), 'fall back: 1:30 happens twice; one minute key, first one kept (documented limit of the contract)')
  const clarityDst = ok(parseGlucoseText(clarity.split('\r\n').slice(0, 1).concat(['1,2026-03-08T01:55:00,EGV,,,,G7,70,,,,,,', '2,2026-03-08T03:00:00,EGV,,,,G7,71,,,,,,']).join('\n')), 'clarity dst')
  check(eq(groupByDay(clarityDst.readings).get('2026-03-08'), [[115, 70], [180, 71]]), 'wall-clock files on the spring-forward day read exactly as printed')

  // ── merge / idempotency ────────────────────────────────────────────────────
  console.log('\n🧩 filing into days')
  const day: StoredReading[] = [[0, 19], [5, 400, 'hi']]
  const first = mergeDay(undefined, 'dexcom', day)
  check(first.changed && first.added === 2 && eq(first.content, { sources: { dexcom: [[0, 19], [5, 400, 'hi']] } }), 'first import adds the readings')
  const again = mergeDay(first.content, 'dexcom', day)
  check(!again.changed && eq(again.content, first.content), 'importing the same readings again changes nothing')
  const withLibre = mergeDay(first.content, 'libre', [[3, 50]])
  check(eq(withLibre.content.sources.dexcom, day) && eq(withLibre.content.sources.libre, [[3, 50]]), 'another source on the same day leaves dexcom untouched')
  const out = mergeDay(withLibre.content, 'dexcom', [[10, 77], [2, 60]])
  check(eq(out.content.sources.dexcom, [[0, 19], [2, 60], [5, 400, 'hi'], [10, 77]]), 'new readings slot in, sorted by minute')
  const fixed = mergeDay(out.content, 'dexcom', [[5, 380]])
  check(fixed.changed && fixed.updated === 1 && eq(fixed.content.sources.dexcom![2], [5, 380]), 'a corrected export replaces that minute')
  check(eq(mergeDay(JSON.stringify({ sources: { dexcom: [[1, 90]] }, note: 'kept' }), 'dexcom', [[1, 90]]).content, { sources: { dexcom: [[1, 90]] }, note: 'kept' }), 'stored as a string or with extra fields: read and kept')
  check(eq(combineDayContents([{ sources: { dexcom: [[1, 90]] } }, { sources: { dexcom: [[2, 91]], libre: [[1, 50]] } }]), { sources: { dexcom: [[1, 90], [2, 91]], libre: [[1, 50]] } }), 'two stored copies of one day fold into one')
  const wholeFileTwice = groupByDay([...c.readings, ...c.readings])
  check(eq(wholeFileTwice, groupByDay(c.readings)), 'a file with every reading duplicated files the same as once')

  const s = summarize(c.readings)
  check(eq(s, { readings: 4, firstDay: '2026-12-24', lastDay: '2026-12-25', days: 2, low: 1, high: 1, under40: 1 }), 'summary: count, date range, Low/High, and the 19 is counted as under 40 (shown, not hidden)')

  // ── not recognized ─────────────────────────────────────────────────────────
  console.log('\n❓ files we do not read')
  const nope = parseGlucoseText('name,colour\nmarzipan,yellow\n')
  check(!nope.ok && /don't recognize/.test(msg(nope)), 'random CSV → clear "not recognized", nothing imported')
  const ever = parseGlucoseText('Eversense CGM System\nDate,Time,Glucose\n12/24/2026,10:00,100\n')
  check(!ever.ok && /Eversense/.test(msg(ever)) && /nothing was imported/i.test(msg(ever)), 'Eversense → says so honestly instead of guessing')
  const emptyClarity = parseGlucoseText(clarity.split('\r\n').slice(0, 4).join('\n'))
  check(!emptyClarity.ok && /no sensor readings/.test(msg(emptyClarity)), 'right format but no readings → says so')
  const badJson = parseGlucoseText('[{"hello":1}]')
  check(!badJson.ok, 'JSON that is neither Nightscout nor Tidepool → not recognized')

  // ── Nightscout client ──────────────────────────────────────────────────────
  console.log('\n🔐 Nightscout site + token')
  check(eq(checkSiteAddress('my-cgm.example.org/'), { ok: true, site: 'https://my-cgm.example.org' }), 'bare address → https, trailing slash trimmed')
  check(!checkSiteAddress('http://my-cgm.example.org').ok, 'http:// refused')
  check(eq(checkSiteAddress('https://my-cgm.example.org:8443/api/v1/entries.json'), { ok: true, site: 'https://my-cgm.example.org:8443' }), 'a pasted API path is tidied away; a port is kept')
  check(!checkSiteAddress('https://example.org/my-nightscout').ok, 'a site under a sub-path refused (the app permission only allows /api/v1/entries.json at the top)')
  check(!checkSiteAddress('https://me:pw@my-cgm.example.org').ok, 'a name/password in the address refused')
  check(!checkSiteAddress('https://my-cgm.example.org/?token=abc').ok, 'a ?query in the address refused (token goes in its own box)')
  const u = new URL(entriesUrl('https://my-cgm.example.org', 'readonly-abc123', 1000, 1000 + 86_400_000))
  check(u.host === 'my-cgm.example.org' && u.pathname === '/api/v1/entries.json' && u.searchParams.get('token') === 'readonly-abc123' && u.searchParams.get('find[date][$gte]') === '1000', 'one URL shape: entries.json, date range, token as ?token=')

  const sent: { url: string; init: any }[] = []
  const fakeOk: Fetcher = async (url, init) => { sent.push({ url, init }); return { ok: true, status: 200, text: async () => JSON.stringify(ns) } }
  const got = ok(await fetchNightscout('https://my-cgm.example.org', 'readonly-abc123', 2, fakeOk, {}, at('2026-12-26T00:00:00Z')), 'NS fetch')
  check(got.readings.length === 3 && sent.length === 1, 'fetch: one request, readings parsed like the file')
  check(new URL(sent[0].url).host === 'my-cgm.example.org' && sent[0].init.redirect === 'error' && sent[0].init.method === 'GET', 'fetch: only that host, GET, redirects refused')
  const r401 = await fetchNightscout('https://my-cgm.example.org', 'nope', 1, async () => ({ ok: false, status: 401, text: async () => '' }))
  check(!r401.ok && /token/.test(msg(r401)), '401 → "check the token" message')
  const rScope = await fetchNightscout('https://my-cgm.example.org', 't', 1, async () => { throw new Error('url not allowed on the configured scope: https://my-cgm.example.org/api') })
  check(!rScope.ok && /isn't allowed to contact outside sites/.test(msg(rScope)), 'blocked by the app permission → says so plainly, points to file upload')
  const rHttp = await fetchNightscout('http://my-cgm.example.org', 't', 1, async () => { throw new Error('should not be called') })
  check(!rHttp.ok && /https/.test(msg(rHttp)), 'http site never fetched')

  console.log(`\n${pass} passed, ${fail} failed`)
  if (fail) process.exit(1)
}

/** A tiny ZIP writer for the fixtures (deflate entries, like Excel writes). */
function makeZip(files: Record<string, string>): Uint8Array {
  const locals: Buffer[] = []
  const centrals: Buffer[] = []
  let offset = 0
  for (const [name, text] of Object.entries(files)) {
    const nameBuf = Buffer.from(name)
    const raw = Buffer.from(text)
    const data = deflateRawSync(raw)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(8, 8)
    local.writeUInt32LE(data.length, 18); local.writeUInt32LE(raw.length, 22); local.writeUInt16LE(nameBuf.length, 26)
    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(8, 10)
    central.writeUInt32LE(data.length, 20); central.writeUInt32LE(raw.length, 24); central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt32LE(offset, 42)
    locals.push(local, nameBuf, data)
    centrals.push(central, nameBuf)
    offset += 30 + nameBuf.length + data.length
  }
  const cd = Buffer.concat(centrals)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 8); end.writeUInt16LE(Object.keys(files).length, 10)
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16)
  return new Uint8Array(Buffer.concat([...locals, cd, end]))
}

main().catch(err => { console.error(err); process.exit(1) })
