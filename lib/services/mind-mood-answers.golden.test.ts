/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5), 2026-12-24
 *
 * mind-mood-answers.golden.test.ts: "Okay, stable" used to be the form talking, not the person.
 *
 * 🔒 All entries here are made up.
 */
import { answerFieldsForSave, medsAnswerFromEntry, medsAnswerText, moodIsOldDefault } from '../../app/mental-health/mind-mood-answers'

let failed = 0
function check(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  (got ${JSON.stringify(got)}, want ${JSON.stringify(want)})`}`)
  if (!ok) failed++
}

console.log('\n🧠 saving: blank stays blank')
const blank = answerFieldsForSave({ mood: '', moodSwingDirection: '', meds: '' })
check('nothing picked: no mood, no swing, no meds answer', [blank.mood, blank.moodSwingDirection, blank.medicationTaken], [undefined, undefined, undefined])
check('every new entry carries the marker', blank.blankMeansNotRecorded, true)
const picked = answerFieldsForSave({ mood: 'down', moodSwingDirection: 'stable', meds: 'no' })
check('what was picked is what is saved', [picked.mood, picked.moodSwingDirection, picked.medicationTaken], ['down', 'stable', false])
check('"yes" is true', answerFieldsForSave({ mood: '', moodSwingDirection: '', meds: 'yes' }).medicationTaken, true)

console.log('\n💊 psych meds: three answers, and the old checkbox')
check('old entry, box not ticked: not answered, never "no"', medsAnswerFromEntry({ medicationTaken: false }), '')
check('old entry, box ticked: yes', medsAnswerFromEntry({ medicationTaken: true }), 'yes')
check('new entry that said no: no', medsAnswerFromEntry({ medicationTaken: false, blankMeansNotRecorded: true }), 'no')
check('new entry that skipped it: not answered', medsAnswerFromEntry({ blankMeansNotRecorded: true }), '')
check('nothing at all', medsAnswerFromEntry(null), '')
check('history line for an old unticked box: none', medsAnswerText({ medicationTaken: false }), null)
check('history line for a real no', medsAnswerText({ medicationTaken: false, blankMeansNotRecorded: true }), "Didn't take psych meds as prescribed")

console.log('\n🔁 open an entry and save it again: same answers')
for (const e of [{ medicationTaken: true }, { medicationTaken: false, blankMeansNotRecorded: true }, { blankMeansNotRecorded: true }]) {
  const again = answerFieldsForSave({ mood: '', moodSwingDirection: '', meds: medsAnswerFromEntry(e) })
  check(`round trip ${JSON.stringify(e)}`, medsAnswerFromEntry(again), medsAnswerFromEntry(e))
}

console.log('\n🙂 an "okay" nobody picked')
check('a check-in that never showed the question', moodIsOldDefault({ mood: 'okay', episodeType: 'cognitive' }), true)
check('a mood check-in might mean it', moodIsOldDefault({ mood: 'okay', episodeType: 'mood' }), false)
check('new entries always mean it', moodIsOldDefault({ mood: 'okay', episodeType: 'cognitive', blankMeansNotRecorded: true }), false)
check('any other mood was picked by a person', moodIsOldDefault({ mood: 'good', episodeType: 'energy' }), false)

if (failed) { console.log(`\n❌ ${failed} failed`); process.exit(1) }
console.log('\n✅ mind-mood-answers: all passed')
