/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * seizure-rescue.golden.test.ts: "Rescue med: 0" was confidently wrong once. Never again.
 * Also: merging two sets of questions into one must not lose a single old answer.
 *
 * 🔒 All entries here are made up.
 */
import { beforeFieldsFromTriggers, rescueStats, rescueSummary, tookRescue, triggersFromEntry, RESCUE_MEDS, RESCUE_RESPONSES } from '../../app/seizure/seizure-rescue'
import { checkAgainstGuide, GUIDES } from './mcp-field-guide'

let failed = 0
function check(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  (got ${JSON.stringify(got)}, want ${JSON.stringify(want)})`}`)
  if (!ok) failed++
}

console.log('\n💊 did they take something?')
check('the old Emergency checkbox still counts', tookRescue({ rescueMedicationUsed: true }), true)
check('naming a medicine counts even without the box', tookRescue({ rescueMedications: ['Lorazepam (Ativan)'] }), true)
check('nothing recorded is not a yes', [tookRescue({}), tookRescue(null), tookRescue({ rescueMedications: [] })], [false, false, false])

console.log('\n💊 one line a doctor can read')
check('everything filled in', rescueSummary({ rescueMedicationUsed: true, rescueMedications: ['Lorazepam (Ativan)'], rescueMinutesIn: 7, rescueResponse: 'partial', rescueMinutesToEffect: 18, rescueMedicationDetails: '0.5 mg' }), 'Lorazepam (Ativan) · taken 7 min in · helped some · 18 min to work · 0.5 mg')
check('an old entry keeps its own words', rescueSummary({ rescueMedicationUsed: true, rescueMedicationDetails: 'Nayzilam at 14:32' }), 'Nayzilam at 14:32')
check('zero minutes is an answer, not a blank', rescueSummary({ rescueMedications: ['X'], rescueMinutesIn: 0 }), 'X · taken right away')
check('only the box ticked', rescueSummary({ rescueMedicationUsed: true }), 'used')

console.log('\n📊 the counts')
const s = rescueStats([
  { rescueMedicationUsed: true },
  { rescueMedications: ['A'], rescueResponse: 'stopped', rescueMinutesIn: 5, rescueMinutesToEffect: 10 },
  { rescueMedications: ['A', 'B'], rescueResponse: 'none', rescueMinutesIn: 9 },
  { rescueMedications: ['B'], rescueResponse: 'unsure', rescueMinutesIn: 7 },
  {},
])
check('four of five took something', s.count, 4)
check('"helped" is out of the ones who said, and "can\'t tell" is not a no', [s.helped, s.answered], [1, 2])
check('typical minutes in is the middle one', s.typicalMinutesIn, 7)
check('one number is still a number', s.typicalMinutesToEffect, 10)
check('nobody recorded it: null, never 0', rescueStats([{ rescueMedicationUsed: true }]).typicalMinutesIn, null)

console.log('\n🕰️ two old sections, one new one, nothing lost')
check('ticked in the old Pre-event box', triggersFromEntry({ flashingLights: true, possibleDehydration: true }), ['Flashing Lights', 'Dehydration'])
check('ticked in both: once', triggersFromEntry({ triggers: ['Flashing Lights'], flashingLights: true }), ['Flashing Lights'])
check('a missed dose comes along', triggersFromEntry({ triggers: ['Stress'], medicationMissed: true }), ['Stress', 'Missed Medication'])
const saved = beforeFieldsFromTriggers(['Stress', 'Illness/Fever', 'Missed Medication', ' a window sliding around ', ''])
check('saving fills in both old places', [saved.recentIllness, saved.medicationMissed, saved.flashingLights], [true, true, undefined])
check('your own words are kept', saved.triggers, ['Stress', 'Illness/Fever', 'Missed Medication', 'a window sliding around'])
check('unticking really unticks', triggersFromEntry(beforeFieldsFromTriggers([])), [])
const old = { triggers: ['Heat/Overheating'], recentIllness: true, medicationMissed: true }
check('open and save an old entry: same answers', triggersFromEntry(beforeFieldsFromTriggers(triggersFromEntry(old))), triggersFromEntry(old))

console.log('\n📖 the guidebook at the AI door')
check('a good entry passes', checkAgainstGuide('seizure', { episodeType: 'focal-aware', rescueMedicationUsed: true, rescueMedications: ['Lorazepam (Ativan)'], rescueMinutesIn: 7, rescueResponse: 'partial', symptoms: ['Déjà vu'], notes: 'x' }), [])
check('null and unknown fields pass', checkAgainstGuide('seizure', { rescueMinutesIn: null, somethingOld: 3 }), [])
check('made-up answers are refused', checkAgainstGuide('seizure', { rescueResponse: 'probably' }).length, 1)
check('text where a number goes is refused', checkAgainstGuide('seizure', { rescueMinutesIn: '7 min' }).length, 1)
check('minus five minutes is refused', checkAgainstGuide('seizure', { rescueMinutesIn: -5 }).length, 1)
check('one medicine as plain text is refused (it would vanish from the counts)', checkAgainstGuide('seizure', { rescueMedications: 'Ativan' }).length, 1)
check('a tracker with no guide is left alone', checkAgainstGuide('pain', { rescueMinutesIn: 'x' }), [])
check('"constructor" is not a tracker', checkAgainstGuide('constructor', { toString: 1 }), [])
const f = GUIDES.seizure.fields as any
check('the guide and the form offer the same medicines', f.rescueMedications.suggestions, [...RESCUE_MEDS])
check('the guide and the form offer the same answers', [...f.rescueResponse.options].sort(), RESCUE_RESPONSES.map(r => r.value).sort())

if (failed) { console.log(`\n${failed} seizure rescue goldens FAILED.`); process.exit(1) }
console.log('\nAll seizure rescue goldens passed.')
