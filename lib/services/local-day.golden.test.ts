/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * 🧪 Golden suite for "what day is it for the person holding the phone?"
 * Runs as if it were 9 pm in New York, when UTC already says tomorrow.
 * ALL DATA HERE IS FAKE. Run: npm test
 */
process.env.TZ = 'America/New_York' // before any date is made

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { daysFromToday, entryMoment, formatDateForStorage, historyEndDay, reallyBelongsTo, storedDay } from '../utils/local-day'
import { entriesInRows, shiftDay } from '../../modules/trackers/body/diabetes/diabetes-merge'

let pass = 0, fail = 0
function check(cond: boolean, label: string) {
  if (cond) { pass++; console.log(`  ✓ ${label}`) }
  else { fail++; console.log(`  ✗ FAIL: ${label}`) }
}

console.log('\n📅 local days')
const ninePm = new Date('2026-12-23T21:00:00-05:00')
check(ninePm.toISOString().startsWith('2026-12-24'), '(the trap: UTC already says Dec 24)')
check(formatDateForStorage(ninePm) === '2026-12-23', 'at 9 pm on Dec 23, today is Dec 23')
check(formatDateForStorage(entryMoment({ date: '2026-05-10' })) === '2026-05-10', 'an old entry with no time still lands on its own day')
check(![{}, null, { timestamp: '', date: 'junk' }].some(e => Number.isNaN(entryMoment(e as any).getTime())), 'nothing saved at all still gives a date that can be shown')
check(historyEndDay('2000-01-01', '2026-12-23', ninePm) === '2026-12-24', 'a history ending today still finds an entry filed under tomorrow')
check(historyEndDay('2026-12-23', '2026-12-23', ninePm) === '2026-12-23', 'asking for one single day still means that day')
check(historyEndDay('2026-11-01', '2026-11-30', ninePm) === '2026-11-30', '"only November" is still only November')
check(historyEndDay('2026-01-01', '2026-12-31', new Date('2026-12-31T21:00:00-05:00')) === '2027-01-01', 'works across New Year')
check(historyEndDay('2026-01-01', '2026-03-08', new Date('2026-03-08T00:30:00-05:00')) === '2026-03-09', 'works on the night the clocks change')

console.log('\n🌙 last night, filed under today by an older version')
check(reallyBelongsTo('2026-12-24', '2026-12-24T02:00:00.000Z') === '2026-12-23', 'saved 9 pm Dec 23, filed Dec 24: belongs to Dec 23')
check(reallyBelongsTo('2026-12-24', '2026-12-24T15:00:00.000Z') === null, 'saved this morning: already in the right place')
check(reallyBelongsTo('2026-12-20', '2026-12-24T02:00:00.000Z') === null, 'an older day filled in later is left alone')
check(reallyBelongsTo('2026-12-24', undefined) === null && reallyBelongsTo('2026-12-24', 'soup') === null, "no idea when it was saved: don't touch it")

console.log('\n🗓️ a stored day is still that day when you show it')
check(storedDay('2026-12-30').getDate() === 30 && storedDay('2026-12-30').getMonth() === 11, 'Dec 30 shows as the 30th, not the 29th')
check(storedDay('2027-01-01').getFullYear() === 2027, "New Year's Day stays in its own year")
check(formatDateForStorage(storedDay('2026-03-08')) === '2026-03-08', 'there and back, on the day the clocks change')
check(storedDay('2026-12-24T02:00:00.000Z').toISOString() === '2026-12-24T02:00:00.000Z', 'something with a time is left alone')
check(Number.isNaN(storedDay('soup').getTime()), "soup is not a date, and doesn't pretend to be")
check(daysFromToday('2026-12-23', ninePm) === 0, 'a refill due today is due today, even at 9 pm')
check(daysFromToday('2026-12-24', ninePm) === 1 && daysFromToday('2026-12-22', ninePm) === -1, 'tomorrow is 1, yesterday is -1')
check(daysFromToday('2026-03-09', new Date('2026-03-07T12:00:00-05:00')) === 2, 'counts days, not hours, across the clock change')

console.log('\n🩸 glucose days')
const e = (id: string, day: string, bg: number) => ({ id, entry_date: day, entry_time: '08:00', blood_glucose: bg, created_at: '', user_id: 'default' })
const rows = [
  // how older versions really stored two readings on one day: a new row per save, filed a day early
  { id: 1, date: '2026-12-22', content: [e('a', '2026-12-23', 90)], metadata: { updated_at: '2026-12-23T13:00:00Z' } },
  { id: 2, date: '2026-12-22', content: [e('a', '2026-12-23', 90), e('b', '2026-12-23', 140)], metadata: { updated_at: '2026-12-23T18:00:00Z' } },
  { id: 3, date: '2026-12-22', content: [e('a', '2026-12-23', 95), e('c', '2026-12-23', 110)], metadata: { updated_at: '2026-12-23T20:00:00Z' } },
]
const got = entriesInRows(rows)
check(got.map(g => g.entry.id).sort().join() === 'a,b,c', 'every reading is found, including the ones that used to go missing')
check(got.find(g => g.entry.id === 'a')?.entry.blood_glucose === 95, 'an edited reading shows its newest value')
check(got.every(g => g.day === '2026-12-23'), 'each reading belongs to the day the person logged it for')
check(entriesInRows([{ id: 9, date: '2025-01-01', content: { blood_glucose: 88 } }])[0].entry.id === 'row-9-0', 'a very old reading with no id still shows')
check(shiftDay('2026-03-01', -1) === '2026-02-28', 'day before March 1 is Feb 28')

console.log('\n🔎 nobody goes back to the UTC day')
// Files allowed to use the UTC day, and why. Anything new has to be added on purpose.
const ALLOWED: Record<string, string> = {
  'app/settings/data-management-modal.tsx': 'backup file name',
  'app/settings/qr-sync-modal.tsx': 'backup file name',
  'lib/database/encrypted-export.ts': 'backup file name',
  'lib/database/demo-profile.ts': 'demo data; shifts UTC days by whole days',
  'lib/database/starter-data.ts': 'demo data',
  'lib/database/interesting-data.ts': 'demo data',
  'lib/database/test-pin-setup.ts': 'test data',
  'lib/database/advanced-hybrid-router.ts': 'nothing in the app calls it',
  'lib/hooks/use-medication-tracker.ts': 'refill reminder: a UTC day in, a UTC day out',
  'lib/services/daily-checkin-scheduler.ts': 'reminder id, must keep matching ids already armed',
  'lib/services/medication-reminder-scheduler.ts': 'reminder id, must keep matching ids already armed',
}
const UTC_DAY = /toISOString\(\)\.(split\('T'\)\[0\]|slice\(0, ?10\))/
const offenders: string[] = []
const walk = (dir: string) => {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    const p = `${dir}/${f.name}`
    if (f.isDirectory()) { if (f.name !== 'node_modules') walk(p) }
    else if (/\.tsx?$/.test(f.name) && !/test\.ts$/.test(f.name) && !ALLOWED[p] && UTC_DAY.test(readFileSync(join(process.cwd(), p), 'utf8'))) offenders.push(p)
  }
}
for (const d of ['app', 'components', 'modules', 'lib', 'hooks']) walk(d)
check(offenders.length === 0, `no file files things under the UTC day${offenders.length ? ': ' + offenders.join(', ') : ''}`)

console.log(`\n${pass} passed, ${fail} failed`)
if (fail > 0) process.exit(1)
