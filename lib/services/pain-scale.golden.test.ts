/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 🧪 Golden suite for MY PAIN SCALE (Ren, 2026-12-13): a person's own anchors print as
 * "How to read my pain numbers", and an empty scale prints NOTHING.
 * Ren's own example anchors (headache ~4, kidney stones 6.5) are used because Ren gave them
 * as the example. Run: npm test
 */

import { normalizePainScale, painScaleLines, isPainScaleEmpty, cleanLevel, PAIN_SCALE_TITLE, type PainScale } from './pain-scale'

let pass = 0, fail = 0
function check(cond: boolean, label: string) {
  if (cond) { pass++; console.log(`  ✓ ${label}`) }
  else { fail++; console.log(`  ✗ FAIL: ${label}`) }
}
function same(a: unknown, b: unknown, label: string) {
  const ok = JSON.stringify(a) === JSON.stringify(b)
  check(ok, ok ? label : `${label}\n      got:      ${JSON.stringify(a)}\n      expected: ${JSON.stringify(b)}`)
}

console.log('\n📏 My pain scale')

// 🫥 empty in → nothing out (never "not filled in" on a doctor page)
same(painScaleLines(undefined), [], 'undefined prints nothing')
same(painScaleLines({}), [], 'an empty scale prints nothing')
same(painScaleLines({ baseline: {}, prompted: {}, ten: { exists: '' }, extra: [], note: '   ' }), [], 'a cleared-out scale prints nothing')
check(isPainScaleEmpty(null), 'null is empty')
check(!isPainScaleEmpty({ prompted: { 5: 'sprained ankle' } }), 'one answer is not empty')

// 📏 Ren's shape, in order: baseline, anchors by number, 10, note
const ren: PainScale = {
  baseline: { value: 3 },
  prompted: { 3: 'sore after a long day', 7: 'can\'t follow a conversation' },
  extra: [{ value: 6.5, label: 'kidney stones' }, { value: 4, label: 'a normal headache' }],
  ten: { exists: 'yes', example: 'bilateral PEs' },
  note: 'my numbers run lower than most',
}
same(painScaleLines(ren), [
  'Baseline: ~3 (everyday).',
  '3 = sore after a long day',
  '4 = a normal headache',
  '6.5 = kidney stones',
  '7 = can\'t follow a conversation',
  '10 = bilateral PEs',
  'my numbers run lower than most.',
], 'Ren\'s example reads in clinician order, extra anchors sorted in among the prompted ones')

// baseline variations
same(painScaleLines({ baseline: { value: 2.5, example: 'achy hips.' } }), ['Baseline: ~2.5 (everyday: achy hips).'], 'baseline with words, trailing period tidied')
same(painScaleLines({ baseline: { example: 'achy hips' } }), ['Baseline (everyday): achy hips.'], 'baseline words with no number still print')

// 10, three honest answers
same(painScaleLines({ ten: { exists: 'no' } }), ['10: does not exist for me.'], '"no" is said plainly')
same(painScaleLines({ ten: { exists: 'not-yet' } }), ['10: not felt yet.'], '"not yet" is its own answer')
same(painScaleLines({ ten: { exists: 'not-yet', example: 'being on fire' } }), ['10: not felt yet (would be: being on fire).'], '"not yet" can still say what it would be')
same(painScaleLines({ ten: { exists: 'yes' } }), [], '"yes" with no example has nothing to tell a doctor, so nothing prints')

// 🧹 storage can hold anything: junk and old shapes never crash and never print garbage
same(normalizePainScale('not json'), {}, 'a garbled string is an empty scale')
same(normalizePainScale(JSON.stringify(ren)).extra?.length, 2, 'a JSON string (how rows come back) is read')
same(normalizePainScale({ extra: [{ value: 11, label: 'too big' }, { value: -1, label: 'too small' }, { value: 5 }, { label: 'no number' }] }), {}, 'anchors outside 0–10 or missing a part are dropped')
same(normalizePainScale({ prompted: { '5': 'string key works' } }).prompted?.[5], 'string key works', 'prompted answers saved with string keys are read')
same(normalizePainScale({ ten: { exists: 'maybe' } }), {}, 'an unknown "does 10 exist" answer is ignored')
same(cleanLevel('6,5'), 6.5, 'a comma decimal is read')
same(cleanLevel('~4'), 4, 'a "~4" is read')
same(cleanLevel(4.25), 4.3, 'one decimal place')
check(painScaleLines({ note: 'x'.repeat(1000) })[0].length <= 241, 'a very long note is capped')
check(PAIN_SCALE_TITLE === 'How to read my pain numbers', 'the block title is the agreed wording')

console.log(`\n  ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
