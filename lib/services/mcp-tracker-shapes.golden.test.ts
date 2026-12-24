/*
 * Golden tests for MCP tracker shapes & expanded field guides.
 * Run via: node scripts/run-goldens.mjs
 */

import {
  canonicalizeTrackerRow,
  matchesSubcategoryFilter,
  findRowPerEntrySpec,
  isDiabetesTarget,
  isAdherenceTarget,
  parseRowEntryContent,
  parseDiabetesRowContent,
  buildDiabetesEntry,
  mergeAdherenceDose,
} from './mcp-tracker-shapes'
import { checkAgainstGuide, GUIDES } from './mcp-field-guide'

let passed = 0
let failed = 0

function assert(name: string, cond: boolean, detail?: string) {
  if (cond) {
    passed++
    console.log(`  PASS: ${name}`)
  } else {
    failed++
    console.error(`  FAIL: ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

console.log('\n[mcp-tracker-shapes.golden.test.ts]')

// 1. Canonicalization in chaos_list_trackers
const hyd = canonicalizeTrackerRow('tracker', 'hydration-hydration-1716000000')
assert('hydration row collapses to tracker/hydration', hyd.category === 'tracker' && hyd.subcategory === 'hydration' && hyd.rowPerEntryAddable === true)

const lines = canonicalizeTrackerRow('tracker', 'lines-tubes-1716000001')
assert('lines-tubes row collapses to tracker/lines-tubes', lines.subcategory === 'lines-tubes' && lines.rowPerEntryAddable === true)

const work = canonicalizeTrackerRow('user', 'missed-work-999')
assert('missed-work row collapses to user/missed-work', work.category === 'user' && work.subcategory === 'missed-work' && work.rowPerEntryAddable === true)

const med = canonicalizeTrackerRow('tracker', 'medications-a4c8e33c-uuid')
assert('medications row collapses but stays read-only', med.subcategory === 'medications' && med.rowPerEntryAddable === false && med.specialAddable === false)

const diab = canonicalizeTrackerRow('health', 'diabetes')
assert('health/diabetes is specialAddable', diab.subcategory === 'diabetes' && diab.specialAddable === true)

const adh = canonicalizeTrackerRow('tracker', 'medication-adherence')
assert('tracker/medication-adherence is specialAddable', adh.subcategory === 'medication-adherence' && adh.specialAddable === true)

// 2. Read filter matching
assert('read filter matches hydration-* when asking for hydration', matchesSubcategoryFilter('tracker', 'hydration-123', 'hydration'))
assert('read filter matches lines-tubes-* when asking for lines-tubes', matchesSubcategoryFilter('tracker', 'lines-tubes-123', 'lines-tubes'))
assert('read filter matches missed-work-* when asking for missed-work', matchesSubcategoryFilter('user', 'missed-work-123', 'missed-work'))
assert('read filter does not cross-match sleep against hydration', !matchesSubcategoryFilter('tracker', 'sleep-123', 'hydration'))

// 3. Storage specs
assert('hydration stringifies content', findRowPerEntrySpec('tracker', 'hydration')?.stringify === true)
assert('lines-tubes stores plain object', findRowPerEntrySpec('tracker', 'lines-tubes')?.stringify === false)
assert('missed-work lives under user category', findRowPerEntrySpec('user', 'missed-work')?.stringify === true)
assert('tracker/missed-work does not match user spec', findRowPerEntrySpec('tracker', 'missed-work') === undefined)
assert('diabetes target requires health/diabetes', isDiabetesTarget('health', 'diabetes') && !isDiabetesTarget('tracker', 'diabetes'))
assert('adherence target requires tracker/medication-adherence', isAdherenceTarget('tracker', 'medication-adherence'))

// 4. Content parsing
assert('parseRowEntryContent reads JSON string', parseRowEntryContent(JSON.stringify({ amount: 250 }))?.amount === 250)
assert('parseRowEntryContent reads plain object', parseRowEntryContent({ deviceType: 'picc' })?.deviceType === 'picc')
assert('parseRowEntryContent rejects malformed JSON', parseRowEntryContent('{bad') === null)
assert('parseDiabetesRowContent reads bare array', parseDiabetesRowContent([{ id: '1', blood_glucose: 112 }]).length === 1)
assert('parseDiabetesRowContent reads stringified array', parseDiabetesRowContent(JSON.stringify([{ id: '1', blood_glucose: 112 }])).length === 1)

// 5. buildDiabetesEntry
const dEntry = buildDiabetesEntry(
  '2026-12-24',
  { id: 'spoofed', source: 'spoofed', blood_glucose: 118, notes: 'post breakfast' },
  '2026-12-24T14:00:00.000Z',
  '09:00',
  'diabetes-ai-1',
)
assert('buildDiabetesEntry stamps app id and source', dEntry.id === 'diabetes-ai-1' && dEntry.source === 'ai-mcp')
assert('buildDiabetesEntry sets entry_date and fallback entry_time', dEntry.entry_date === '2026-12-24' && dEntry.entry_time === '09:00')
assert('buildDiabetesEntry preserves blood_glucose', dEntry.blood_glucose === 118)

// 6. mergeAdherenceDose (no overwrites!)
const firstDose = mergeAdherenceDose(
  null,
  '2026-12-24',
  { medicationName: 'Metformin', dose: '500 mg', time: '8:00 AM' },
  '2026-12-24T13:00:00.000Z',
  { id: 'med-1', name: 'Metformin', dose: '500 mg', time: '8:00 AM' },
)
assert('first dose links matched med id with time slot', firstDose.doseKey === 'med-1@8:00 AM')
assert('first dose formats BID display name', firstDose.displayName === 'Metformin (8:00 AM)')

const secondDose = mergeAdherenceDose(
  firstDose.content,
  '2026-12-24',
  { medicationName: 'Vitamin D', dose: '2000 IU' },
  '2026-12-24T13:05:00.000Z',
)
assert('second dose preserves first dose in expected and taken', secondDose.content.expected.length === 2 && 'med-1@8:00 AM' in secondDose.content.taken)
assert('second dose adds new dose to taken', secondDose.doseKey in secondDose.content.taken)

// 7. Field guides
assert('all key trackers have field guides', ['hydration', 'sleep', 'movement', 'sensory', 'lines-tubes', 'diabetes', 'medication-adherence', 'missed-work'].every(k => k in GUIDES))
assert('diabetes guide accepts valid reading', checkAgainstGuide('diabetes', { blood_glucose: 124, carbs: 30 }).length === 0)
assert('diabetes guide rejects out-of-range glucose', checkAgainstGuide('diabetes', { blood_glucose: 2 }).length > 0)
assert('lines-tubes guide rejects unknown deviceType', checkAgainstGuide('lines-tubes', { deviceType: 'toaster' }).length > 0)
assert('sleep guide accepts sparse hoursSlept', checkAgainstGuide('sleep', { hoursSlept: 7.5 }).length === 0)
assert('movement guide rejects string energyBefore', checkAgainstGuide('movement', { energyBefore: 'high' }).length > 0)

console.log(`\nResult: ${passed} passed, ${failed} failed\n`)
if (failed > 0) process.exit(1)
