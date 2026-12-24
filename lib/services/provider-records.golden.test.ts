/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * 🧪 Golden suite for doctors, appointment plans and appointment reviews: old ones
 * saved under any date still show up, exactly once, and edit/delete hit the right one.
 * ALL DATA HERE IS FAKE. Run: npm test
 */

import {
  PROVIDER_STORE_DATE, ProviderStore, StoredRow, formatAppointmentDate, isUpcomingAppointment,
  loadProviderRecords, pickCurrentRecords, deleteProviderRecord, saveProviderRecord,
} from '../appointments/provider-records'

let pass = 0, fail = 0
function check(cond: boolean, label: string) {
  if (cond) { pass++; console.log(`  ✓ ${label}`) }
  else { fail++; console.log(`  ✗ FAIL: ${label}`) }
}

const plan = (id: string, goals: string, updatedAt: string) =>
  JSON.stringify({ id, providerId: 'p1', providerName: 'Dr. Fake', appointmentDate: '2026-12-30', appointmentGoals: goals, updatedAt })
const row = (date: string, subcategory: string, content: any, updated_at = '2026-12-01T00:00:00Z'): StoredRow =>
  ({ date, subcategory, content, metadata: { updated_at } })

/** A tiny pretend database that behaves like useDailyData(). */
function fakeStore(rows: StoredRow[], now = '2026-12-23T12:00:00Z'): ProviderStore & { rows: StoredRow[] } {
  const store = {
    rows,
    getAllCategoryData: async () => store.rows.map(r => ({ ...r })),
    saveData: async (date: string, _c: string, subcategory: string, content: any) => {
      const hit = store.rows.find(r => r.date === date && r.subcategory === subcategory)
      if (hit) { hit.content = content; hit.metadata = { ...hit.metadata, updated_at: now } }
      else store.rows.push(row(date, subcategory, content, now))
    },
    deleteData: async (date: string, _c: string, subcategory: string) => {
      store.rows = store.rows.filter(r => !(r.date === date && r.subcategory === subcategory))
    },
  }
  return store
}

async function run() {
  console.log('\n🩺 provider records')

  // Loading
  const mixed = pickCurrentRecords([
    row(PROVIDER_STORE_DATE, 'providers-p1', JSON.stringify({ id: 'p1', name: 'Dr. Fake' })),
    row('2026-03-02', 'providers-p2', JSON.stringify({ id: 'p2', name: 'Dr. Oldkey' })),
    row('2026-12-24', 'appointment-plan-1', plan('1', 'filed under tomorrow', '2026-12-23T02:00:00Z')),
    row('2026-01-05', 'appointment-plan-2', plan('2', 'from January', '2026-01-05T02:00:00Z')),
    row('2026-01-05', 'appointment-review-9', JSON.stringify({ id: '9', providerName: 'Dr. Fake' })),
    row('2026-01-05', 'demographics', '{"name":"not ours"}'),
    row('2026-01-05', 'appointment-plan-bad', '{garbled'),
  ])
  check(mixed.providers.length === 2, 'providers load from the fixed key AND from old dates')
  check(mixed.plans.length === 2, 'plans saved under any date show up; a garbled row is skipped')
  check(mixed.reviews.length === 1, 'reviews load too')

  const twice = pickCurrentRecords([
    row(PROVIDER_STORE_DATE, 'appointment-plan-1', plan('1', 'older copy', '2026-05-01T00:00:00Z'), '2026-12-20T00:00:00Z'),
    row('2026-06-01', 'appointment-plan-1', plan('1', 'newest words', '2026-06-01T00:00:00Z'), '2026-06-01T00:00:00Z'),
  ])
  check(twice.plans.length === 1, 'the same plan in two places shows once')
  check(twice.plans[0].appointmentGoals === 'newest words', 'and it is the copy the person edited last')

  check(pickCurrentRecords([
    row('2026-06-01', 'appointment-plan-1', plan('1', 'x', '2026-06-01T00:00:00Z')),
    row(PROVIDER_STORE_DATE, 'appointment-plan-1', '', '2026-07-01T00:00:00Z'),
  ]).plans.length === 0, 'deleted stays deleted even if an old copy is still around')
  check(pickCurrentRecords([
    row(PROVIDER_STORE_DATE, 'appointment-plan-1', '{garbled', '2026-07-01T00:00:00Z'),
    row('2026-06-01', 'appointment-plan-1', plan('1', 'readable', '2026-06-01T00:00:00Z')),
  ]).plans[0]?.appointmentGoals === 'readable', 'an unreadable copy never hides a readable one')

  // Reading must not write
  const quiet = fakeStore([row('2026-01-05', 'appointment-plan-2', plan('2', 'a', '2026-01-05T00:00:00Z'))])
  const before = JSON.stringify(quiet.rows)
  await loadProviderRecords(quiet.getAllCategoryData)
  check(JSON.stringify(quiet.rows) === before, 'loading changes nothing in the database')

  // Editing an old one
  const edit = fakeStore([
    row('2026-01-05', 'appointment-plan-2', plan('2', 'before', '2026-01-05T00:00:00Z')),
    row('2026-01-05', 'appointment-plan-3', plan('3', 'leave me alone', '2026-01-05T00:00:00Z')),
  ])
  await saveProviderRecord(edit, 'plan', JSON.parse(plan('2', 'after', '2026-12-23T12:00:00Z')))
  const afterEdit = await loadProviderRecords(edit.getAllCategoryData)
  check(afterEdit.plans.length === 2, 'editing an old plan does not make a second one')
  check(afterEdit.plans.find(p => p.id === '2')?.appointmentGoals === 'after', 'the edit is what you see')
  check(afterEdit.plans.find(p => p.id === '3')?.appointmentGoals === 'leave me alone', 'the plan next to it is untouched')

  // Save fails → the old copy must survive
  const broken = fakeStore([row('2026-01-05', 'appointment-plan-2', plan('2', 'precious', '2026-01-05T00:00:00Z'))])
  broken.saveData = async () => { throw new Error('disk full') }
  let threw = false
  try { await saveProviderRecord(broken, 'plan', JSON.parse(plan('2', 'x', '2026-12-23T12:00:00Z'))) } catch { threw = true }
  check(threw && (await loadProviderRecords(broken.getAllCategoryData)).plans[0]?.appointmentGoals === 'precious',
    'if a save fails, the old copy is still there and the page hears about it')

  // Deleting
  await deleteProviderRecord(edit, 'plan', '3')
  const afterDelete = await loadProviderRecords(edit.getAllCategoryData)
  check(afterDelete.plans.length === 1 && afterDelete.plans[0].id === '2', 'delete removes that one and only that one')
  check(!JSON.stringify(edit.rows).includes('leave me alone'), 'and its words are gone from the database')

  // Days
  const dec30 = new Date(2026, 11, 30).toLocaleDateString()
  check(formatAppointmentDate('2026-12-30') === dec30, 'Dec 30 is shown as Dec 30, not Dec 29')
  check(formatAppointmentDate('') === 'No date', 'a missing date says so')
  check(isUpcomingAppointment('2026-12-30', new Date(2026, 11, 30, 21, 0)), "today's appointment is still upcoming at 9 pm")
  check(!isUpcomingAppointment('2026-12-30', new Date(2026, 11, 31, 0, 5)), 'and past the next day')

  console.log(`\n${pass} passed, ${fail} failed`)
  if (fail > 0) process.exit(1)
}
void run()
