/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * urine-dipstick.golden.test.ts: the 10-pad strip reads the way the bottle does.
 * A pad nobody read is BLANK (never "negative"), anything above the bottom block is
 * "not negative", and words an AI or another brand saved are kept, never guessed into a block.
 *
 * 🔒 All readings here are made up.
 *
 * Run: npm test   (scripts/run-goldens.mjs compiles every *.golden.test.ts here)
 */

import {
  DIPSTICK_PARAMS, DIPSTICK_PARAM_IDS, getDipstickParam, padStatus, notNegativePads, padsRead,
  blockLabel, sgConcentration, findBlock,
} from '../../app/urine-dipstick/dipstick-constants'

let failed = 0
function check(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  (got ${JSON.stringify(got)}, want ${JSON.stringify(want)})`}`)
  if (!ok) failed++
}

console.log('\nUrine dipstick goldens:')

const P = (id: string) => getDipstickParam(id)!

// 📋 The strip itself
check('ten pads', DIPSTICK_PARAMS.length, 10)
check('the standard ten', [...DIPSTICK_PARAM_IDS].sort(), ['bilirubin', 'blood', 'glucose', 'ketones', 'leukocytes', 'nitrite', 'ph', 'protein', 'specificGravity', 'urobilinogen'])
check('every pad has at least two blocks', DIPSTICK_PARAMS.every(p => p.blocks.length >= 2), true)
check('block values are unique within each pad', DIPSTICK_PARAMS.every(p => new Set(p.blocks.map(b => b.value)).size === p.blocks.length), true)
check('every "normal" value is a real block', DIPSTICK_PARAMS.every(p => p.normal === null || p.normal.every(v => p.blocks.some(b => b.value === v))), true)
check('SG runs 1.000 → 1.030', P('specificGravity').blocks.map(b => b.value), ['1.000', '1.005', '1.010', '1.015', '1.020', '1.025', '1.030'])
check('pH runs 5.0 → 8.5', [P('ph').blocks[0].value, P('ph').blocks[P('ph').blocks.length - 1].value], ['5.0', '8.5'])

// 🕳️ Blank is blank, never negative
check('missing pad is blank', padStatus(P('glucose'), undefined), 'blank')
check('null pad is blank', padStatus(P('glucose'), null), 'blank')
check('empty-text pad is blank', padStatus(P('glucose'), '  '), 'blank')
check('blank pad has no label', blockLabel(P('glucose'), undefined), '')

// ✅ Reading the blocks
check('negative glucose is normal', padStatus(P('glucose'), 'negative'), 'normal')
check('trace ketones are not negative', padStatus(P('ketones'), 'trace'), 'not-negative')
check('positive nitrite is not negative', padStatus(P('nitrite'), 'positive'), 'not-negative')
check('urobilinogen 1 is in the normal range', padStatus(P('urobilinogen'), '1'), 'normal')
check('urobilinogen 4 is not', padStatus(P('urobilinogen'), '4'), 'not-negative')
check('pH is a reading, not negative/positive', padStatus(P('ph'), '6.5'), 'reading')
check('SG is a reading', padStatus(P('specificGravity'), '1.020'), 'reading')
check('the label shows the bottle units', blockLabel(P('glucose'), '250'), '250 mg/dL (+)')

// 🔤 Shapes an AI (or another brand) might save
check('case-insensitive: "Trace"', padStatus(P('ketones'), 'Trace'), 'not-negative')
check('a label typed in full still matches', findBlock(P('glucose'), 'Negative')?.value, 'negative')
check('"1.02" is SG 1.020', findBlock(P('specificGravity'), '1.02')?.value, '1.020')
check('7 (a number) is pH 7.0', findBlock(P('ph'), 7)?.value, '7.0')
check('words not on the chart are kept, not guessed', padStatus(P('protein'), 'kinda green'), 'unrecognised')
check('…and shown exactly as saved', blockLabel(P('protein'), 'kinda green'), 'kinda green')

// 🧮 Whole strips
const strip = { leukocytes: 'small', nitrite: 'negative', ph: '6.0', specificGravity: '1.025', ketones: 'trace', glucose: undefined }
check('pads read counts only filled pads', padsRead(strip), 5)
check('not-negative pads named', notNegativePads(strip).map(p => p.id), ['leukocytes', 'ketones'])
check('an empty strip has nothing flagged', notNegativePads({}).length, 0)

// 💧 SG concentration words
check('1.000 is very dilute', sgConcentration('1.000'), 'very dilute')
check('1.005 is very dilute', sgConcentration('1.005'), 'very dilute')
check('1.015 is mid-range', sgConcentration('1.015'), 'mid-range')
check('1.025 is concentrated', sgConcentration('1.025'), 'concentrated')
check('1.030 is concentrated', sgConcentration('1.030'), 'concentrated')
check('blank SG says nothing', sgConcentration(undefined), '')
check('nonsense SG says nothing', sgConcentration('7'), '')

if (failed) {
  console.error(`\n${failed} urine dipstick golden(s) FAILED.`)
  process.exit(1)
}
console.log('\nAll urine dipstick goldens passed.\n')
