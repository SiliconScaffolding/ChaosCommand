/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5), 2026-12-24
 *
 * anxiety-prn.golden.test.ts: a PRN taken mid-panic used to be the last checkbox of a
 * collapsed coping list. Now it has its own section, and nothing already saved is lost.
 *
 * 🔒 All entries here are made up.
 */
import { copingWithoutPrn, prnFieldsForSave, prnFormFromEntry, prnStats, prnSummary, tookAnxietyPrn, EMPTY_PRN_FORM } from '../../app/anxiety-tracker/anxiety-prn'

let failed = 0
function check(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  (got ${JSON.stringify(got)}, want ${JSON.stringify(want)})`}`)
  if (!ok) failed++
}

console.log('\n💊 did they take something?')
check('the old coping checkbox still counts', tookAnxietyPrn({ copingStrategies: ['deep-breathing', 'medication'] }), true)
check('the new section counts', tookAnxietyPrn({ rescueMedicationUsed: true }), true)
check('naming a med counts', tookAnxietyPrn({ rescueMedications: ['hydroxyzine'] }), true)
check('nothing recorded is not a yes', [tookAnxietyPrn({}), tookAnxietyPrn(null), tookAnxietyPrn({ copingStrategies: ['music'] })], [false, false, false])

console.log('\n💾 saving')
const saved = prnFieldsForSave({ took: true, medName: 'hydroxyzine, propranolol ', minutesIn: '0', response: 'partial', minutesToEffect: '', details: ' 25 mg ' }, ['music'])
check('both meds, in their own words', saved.rescueMedications, ['hydroxyzine', 'propranolol'])
check('0 minutes is an answer ("right away")', saved.rescueMinutesIn, 0)
check('blank minutes is not recorded, never 0', saved.rescueMinutesToEffect, undefined)
check('old coping place kept in step', saved.copingStrategies, ['music', 'medication'])
check('details trimmed', saved.rescueMedicationDetails, '25 mg')
const notTaken = prnFieldsForSave({ ...EMPTY_PRN_FORM, medName: 'leftover text' }, ['music', 'medication'])
check('unticking really unticks (both places)', [notTaken.copingStrategies, notTaken.rescueMedicationUsed, notTaken.rescueMedications], [['music'], undefined, undefined])
check('the coping list on screen never shows the PRN row', copingWithoutPrn(['medication', 'music']), ['music'])

console.log('\n🔁 open and save again: same answers')
const old = { copingStrategies: ['medication', 'walking'] }
const reopened = prnFormFromEntry(old)
check('old checkbox entry opens with the box ticked', reopened.took, true)
const resaved = prnFieldsForSave(reopened, copingWithoutPrn(old.copingStrategies))
check('and saves as a yes, nothing invented', [resaved.rescueMedicationUsed, resaved.rescueMedications, resaved.rescueMinutesIn, resaved.copingStrategies], [true, undefined, undefined, ['walking', 'medication']])
const full = { rescueMedicationUsed: true, rescueMedications: ['hydroxyzine'], rescueMinutesIn: 10, rescueResponse: 'stopped' as const, rescueMinutesToEffect: 30, copingStrategies: ['medication'] }
const back = prnFieldsForSave(prnFormFromEntry(full), [])
check('full entry round-trips', [back.rescueMedications, back.rescueMinutesIn, back.rescueResponse, back.rescueMinutesToEffect], [['hydroxyzine'], 10, 'stopped', 30])

console.log('\n📊 summary + counts')
check('one line a doctor can read', prnSummary(full), 'hydroxyzine · taken 10 min in · stopped it · 30 min to work')
const s = prnStats([
  { copingStrategies: ['medication'] },
  { rescueMedicationUsed: true, rescueMedications: ['A'], rescueResponse: 'none', rescueMinutesIn: 5 },
  { rescueMedicationUsed: true, rescueMedications: ['A'], rescueResponse: 'unsure' },
  {},
])
check('three of four took one (old box included)', s.count, 3)
check('"helped" is out of the ones who said', [s.helped, s.answered], [0, 1])
check('typical minutes from what was recorded', s.typicalMinutesIn, 5)
check('nobody recorded it: null, never 0', prnStats([{ copingStrategies: ['medication'] }]).typicalMinutesToEffect, null)

if (failed) { console.log(`\n❌ ${failed} failed`); process.exit(1) }
console.log('\n✅ anxiety-prn: all passed')
