/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * rating.golden.test.ts: a BLANK level is "not rated", never 0 and never "/10".
 * The bug (2026-12-10): 48 back-filled entries with no level showed "🌈 /10", and the
 * stats tiles read "Avg level 0 · Peak 0".
 *
 * 🔒 All values here are made up.
 *
 * Run: npm test   (scripts/run-goldens.mjs compiles every *.golden.test.ts here)
 */

import {
  readRating, readRatingFrom, ratingText, summarizeRatings, ratedOfText, statText, isRated, NOT_RATED,
} from './rating'

let failed = 0
function check(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  (got ${JSON.stringify(got)}, want ${JSON.stringify(want)})`}`)
  if (!ok) failed++
}

console.log('\nRating (blank = not rated) goldens:')

// 🔴 The bug itself
check('null is not a rating', readRating(null), null)
check('undefined is not a rating', readRating(undefined), null)
check('empty text is not a rating', readRating(''), null)
check('a blank badge says "not rated", never "/10"', ratingText(null), NOT_RATED)
check('undefined badge says "not rated"', ratingText(undefined), 'not rated')
const backfill = [null, null, null, null, null, null]
check('six blanks: no average (not 0)', summarizeRatings(backfill).avg, null)
check('six blanks: no peak (not 0)', summarizeRatings(backfill).peak, null)
check('six blanks: all counted as unrated', summarizeRatings(backfill).unrated, 6)
check('a blank average tile shows "—", not 0', statText(summarizeRatings(backfill).avg), '—')

// 🟢 Zero is a REAL answer and must stay one (positive control)
check('0 is a rating', readRating(0), 0)
check('0 badge reads 0/10', ratingText(0), '0/10')
check('0 counts as rated', isRated(0), true)

// ➗ Mixed: blanks are left out of the maths, not averaged as zeros
const mixed = [7, null, 5, undefined, '', 9]
const s = summarizeRatings(mixed)
check('mixed: avg of rated only (7,5,9 → 7)', s.avg, 7)
check('mixed: peak', s.peak, 9)
check('mixed: low', s.low, 5)
check('mixed: rated count', s.rated, 3)
check('mixed: unrated count', s.unrated, 3)
check('mixed: the line says what was left out', ratedOfText(s), 'avg of 3 rated · 3 not rated')
check('all rated: no "not rated" noise', ratedOfText(summarizeRatings([4, 6])), 'avg of 2 rated')
check('none rated: says so', ratedOfText(summarizeRatings([null, null])), 'none of 2 rated yet')
check('no entries: empty line', ratedOfText(summarizeRatings([])), '')
check('average rounds to one decimal', summarizeRatings([7, 8, 8]).avg, 7.7)

// 🔤 Shapes an AI might have stored
check('a number sent as text still reads', readRating('7'), 7)
check('padded number text reads', readRating(' 6.5 '), 6.5)
check('words are not turned into numbers', readRating('moderate'), null)
check('off the scale is not a level', readRating(15), null)
check('negative is not a level', readRating(-1), null)
check('NaN is not a level', readRating(Number.NaN), null)
check('a 1-5 scale respects its own top', readRating(5, 5), 5)
check('…and its badge', ratingText(4, 5), '4/5')
check('first field holding a real rating wins', readRatingFrom({ severity: null, painLevel: 6 }, ['severity', 'painLevel']), 6)
check('no rating anywhere → null', readRatingFrom({ severity: null }, ['severity', 'painLevel']), null)
check('not an object → null', readRatingFrom(null, ['severity']), null)

// 🧾 Tile text
check('statText keeps a real 0', statText(0), '0')
check('statText with digits', statText(3.25, 1), '3.3')

if (failed) {
  console.error(`\n${failed} rating golden(s) FAILED.`)
  process.exit(1)
}
console.log('\nAll rating goldens passed.\n')
