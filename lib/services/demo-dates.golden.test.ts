/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * demo-dates.golden.test.ts: whatever day you open the demo, it ends today.
 */
import { demoEndingToday, demoIsOld, slideDates } from '../database/demo-dates'
import { readFileSync } from 'node:fs'

let failed = 0
function check(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  (got ${JSON.stringify(got)}, want ${JSON.stringify(want)})`}`)
  if (!ok) failed++
}

console.log('\n📅 sliding')
check('days move, times stay', slideDates({ date: '2026-02-27', at: '2026-02-27T23:30:00.000Z', n: 5, note: 'since 2026' }, 2), { date: '2026-03-01', at: '2026-03-01T23:30:00.000Z', n: 5, note: 'since 2026' })
check('dates inside an entry saved as text move too', slideDates('{"date":"2026-05-01","notes":"tea"}', 1), '{"date":"2026-05-02","notes":"tea"}')
check('ordinary words are left alone', [slideDates('{not json', 1), slideDates('May 5', 1)], ['{not json', 'May 5'])
check('across a clock change', slideDates('2026-01-10', 90), '2026-04-10')

const rows = [{ date: '2026-03-01', content: { date: '2026-03-01' } }, { date: '2026-05-24', content: '' }, { date: '2000-01-01', content: { x: 1 } }]
for (const [label, now, want] of [
  ['next March', new Date(2027, 2, 9, 9), '2027-03-09'], ['late in the evening is still today', new Date(2026, 11, 24, 23, 30), '2026-12-24'], ['years from now', new Date(2031, 6, 4, 12), '2031-07-04'],
] as const) check(label, demoEndingToday(rows, now)[1].date, want)
const moved = demoEndingToday(rows, new Date(2027, 2, 9, 9))
check('the gaps between days are kept, inside and out', [moved[0].date, moved[0].content.date], ['2026-12-15', '2026-12-15'])
check('settings stay parked', moved[2].date, '2000-01-01')

console.log('\n📅 the real sample')
const sample = JSON.parse(readFileSync('lib/database/demo-fixture.json', 'utf8')).daily_data
const now = new Date(2028, 1, 29, 12), days = demoEndingToday(sample, now).map((r: any) => r.date).filter((d: string) => d > '2001').sort()
check('ends today, and all of it is inside 90 days', [days[days.length - 1], days[0] >= '2027-12-01'], ['2028-02-29', true])

const inside = demoEndingToday(sample, now).map((r: any) => ({ row: r.date, entry: typeof r.content === 'string' && r.content[0] === '{' ? JSON.parse(r.content).date : r.content?.date })).filter((x: any) => x.entry)
check('no entry is left behind in the spring of 2026', inside.filter((x: any) => x.entry < '2027-11-30').length, 0)

console.log('\n📅 when to do it again')
check('same day: leave a visitor\'s changes alone', demoIsOld('2026-12-24', new Date(2026, 11, 24, 23)), false)
check('another day, or never noted: slide it', [demoIsOld('2026-12-24', new Date(2026, 11, 25, 1)), demoIsOld(null)], [true, true])

if (failed) { console.log(`\n❌ ${failed} failed`); process.exit(1) }
console.log('\n✅ demo-dates: all good')
