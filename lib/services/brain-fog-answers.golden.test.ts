/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5), 2026-12-24
 *
 * brain-fog-answers.golden.test.ts: "Other" used to be saved as the word "Other".
 */
import { withExtras, withTypedOther } from '../../app/brain-fog/brain-fog-answers'

let failed = 0
function check(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  (got ${JSON.stringify(got)}, want ${JSON.stringify(want)})`}`)
  if (!ok) failed++
}

console.log('\n🌫️ "Other" says what')
check('typed words replace the bare "Other"', withTypedOther(['Stress', 'Other'], ' the heat, a long call '), ['Stress', 'the heat', 'a long call'])
check('typed words count even without ticking Other', withTypedOther(['Stress'], 'fluorescent lights'), ['Stress', 'fluorescent lights'])
check('Other ticked, nothing typed: still "Other", nothing invented', withTypedOther(['Other'], '  '), ['Other'])
check('nothing at all stays nothing', withTypedOther([], ''), [])
check('no doubles', withTypedOther(['Stress'], 'Stress'), ['Stress'])

console.log('\n✏️ editing shows your own words')
check('custom answers come back as choices', withExtras(['Stress', 'Other'], ['Stress', 'the heat']), ['Stress', 'Other', 'the heat'])

if (failed) { console.log(`\n❌ ${failed} failed`); process.exit(1) }
console.log('\n✅ brain-fog-answers: all passed')
