/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * 🩺📅 PROVIDER RECORDS: the ONE place that knows where doctors, appointment
 * plans and appointment reviews are kept.
 *
 * These three things don't belong to a day. A doctor isn't "a thing that happened
 * on Tuesday." So they all live under one fixed key (PROVIDER_STORE_DATE) and are
 * always loaded by CATEGORY, never by date. (CHA-202)
 *
 * Why this file exists: the Providers page learned that in CHA-202, but the
 * planner, the review form, the medication form and the Appointments page each had
 * their own copy of the loading code, and those copies kept looking under "today."
 * Result: nobody could plan an appointment at all. One copy now.
 *
 * 🛟 The safety rules, in plain words:
 *   - Old plans and reviews saved under some other date still show up.
 *   - If the same plan was saved in two places, you see it ONCE: the newest copy.
 *   - Deleting removes every copy, so an old one can't come back from the dead.
 *   - Reading never changes anything. Only saving or deleting something moves it.
 */

export const PROVIDER_STORE_DATE = '2000-01-01'

const USER_CATEGORY = 'user' // CATEGORIES.USER, spelled out so this file stays test-friendly

const PREFIX = {
  provider: 'providers-',
  plan: 'appointment-plan-',
  review: 'appointment-review-',
} as const

export type ProviderRecordKind = keyof typeof PREFIX

export interface Provider {
  id: string
  name: string
  specialty: string
  organization: string
  phone: string
  address: string
  rating?: string
  website?: string
  notes?: string
  tags?: string[]
  createdAt: string
  updatedAt: string
}

export interface AppointmentPlan {
  id: string
  providerId: string
  providerName: string
  appointmentDate: string
  appointmentTime: string
  lastVisitNotes: string
  newSymptoms: string
  appointmentGoals: string
  testsToDiscuss: string
  medicationQuestions: string
  questionsToAsk: string
  importedFromTags: string[]
  addToCalendar: boolean
  reminderEnabled: boolean
  reminderDays: number
  createdAt: string
  updatedAt: string
}

export interface AppointmentReview {
  id: string
  providerId: string
  providerName: string
  appointmentDate: string
  wentWell: string
  couldImprove: string
  testsOrReferrals: string
  doctorFeeling: string
  diagnosisMedChanges: string
  followUpNeeded: string
  overallRating: number
  createdAt: string
  updatedAt: string
}

/** The bits of a database row this file needs. */
export interface StoredRow {
  date: string
  subcategory: string
  content: any
  metadata?: { updated_at?: string; created_at?: string; deleted_at?: string }
}

/** The bits of useDailyData() this file needs. */
export interface ProviderStore {
  getAllCategoryData: (category: string) => Promise<StoredRow[]>
  saveData: (date: string, category: string, subcategory: string, content: any) => Promise<void>
  deleteData: (date: string, category: string, subcategory: string) => Promise<void>
}

export interface ProviderRecords {
  providers: Provider[]
  plans: AppointmentPlan[]
  reviews: AppointmentReview[]
}

/** Read a row's content. Deleted rows (blank content) and unreadable ones give null. */
function readContent(row: StoredRow): any | null {
  if (row.metadata?.deleted_at || !row.content) return null
  if (typeof row.content !== 'string') return row.content
  try {
    return JSON.parse(row.content)
  } catch {
    return null
  }
}

/** When was this copy last really changed? The record's own stamp beats the row's,
 *  because moving a row re-stamps the row without anybody editing anything. */
function changedAt(row: StoredRow, content: any | null): number {
  const stamp = (content && content.updatedAt) || row.metadata?.deleted_at ||
    row.metadata?.updated_at || row.metadata?.created_at
  const t = stamp ? new Date(stamp).getTime() : NaN
  return Number.isNaN(t) ? 0 : t
}

/** Turn raw rows into what should be on screen: newest copy of each, once. */
export function pickCurrentRecords(rows: StoredRow[]): ProviderRecords {
  const out: ProviderRecords = { providers: [], plans: [], reviews: [] }
  const newest = new Map<string, { row: StoredRow; content: any | null; at: number }>()

  for (const row of rows || []) {
    const sub = row?.subcategory || ''
    if (!Object.values(PREFIX).some(p => sub.startsWith(p))) continue
    const content = readContent(row)
    // Garbled is not the same as deleted: a copy we can't read must never hide one we can.
    const isDeletion = !!row.metadata?.deleted_at || !row.content
    if (!content && !isDeletion) continue
    const at = changedAt(row, content)
    const best = newest.get(sub)
    const wins = !best || at > best.at ||
      // Exact tie: a readable copy beats a deletion, then the stable key wins.
      (at === best.at && ((!!content && !best.content) ||
        (!!content === !!best.content && row.date === PROVIDER_STORE_DATE)))
    if (wins) newest.set(sub, { row, content, at })
  }

  for (const [sub, { content }] of newest) {
    if (!content) continue
    if (sub.startsWith(PREFIX.provider)) out.providers.push(content)
    else if (sub.startsWith(PREFIX.plan)) out.plans.push(content)
    else out.reviews.push(content)
  }
  return out
}

export async function loadProviderRecords(
  getAllCategoryData: ProviderStore['getAllCategoryData']
): Promise<ProviderRecords> {
  return pickCurrentRecords(await getAllCategoryData(USER_CATEGORY))
}

/** Remove copies of one record that were saved under some other date. */
async function clearOldCopies(store: ProviderStore, subcategory: string): Promise<void> {
  const rows = await store.getAllCategoryData(USER_CATEGORY)
  const dates = new Set(
    rows.filter(r => r.subcategory === subcategory && r.date && r.date !== PROVIDER_STORE_DATE).map(r => r.date)
  )
  for (const date of dates) {
    try {
      await store.deleteData(date, USER_CATEGORY, subcategory)
    } catch (e) {
      // Harmless: the newest copy still wins when loading.
      console.warn('An older copy could not be tidied away:', e)
    }
  }
}

/** Save (new or edited). The new copy is safely stored BEFORE any old copy goes. */
export async function saveProviderRecord(
  store: ProviderStore,
  kind: ProviderRecordKind,
  record: { id: string }
): Promise<void> {
  const subcategory = PREFIX[kind] + record.id
  await store.saveData(PROVIDER_STORE_DATE, USER_CATEGORY, subcategory, JSON.stringify(record))
  await clearOldCopies(store, subcategory)
}

/** Delete everywhere. Blanking the main row (instead of dropping it) leaves a
 *  "this was deleted" marker, so a copy synced back from a phone stays deleted. */
export async function deleteProviderRecord(
  store: ProviderStore,
  kind: ProviderRecordKind,
  id: string
): Promise<void> {
  const subcategory = PREFIX[kind] + id
  await store.saveData(PROVIDER_STORE_DATE, USER_CATEGORY, subcategory, '')
  await clearOldCopies(store, subcategory)
}

// ─────────────────────────────────────────────────────────────────────────────
// 📅 Appointment days. "2026-12-30" on its own is read as midnight in LONDON, so
// in the US it printed as Dec 29 and today's appointment counted as already past.
// ─────────────────────────────────────────────────────────────────────────────

/** Noon local time on that day: far enough from midnight to never slip a day. */
export function appointmentDay(date: string): Date {
  return new Date(/^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T12:00:00` : date)
}

export function formatAppointmentDate(date: string): string {
  const d = appointmentDay(date)
  return Number.isNaN(d.getTime()) ? 'No date' : d.toLocaleDateString()
}

/** Today counts as upcoming, all day long. */
export function isUpcomingAppointment(date: string, now: Date = new Date()): boolean {
  const endOfDay = appointmentDay(date)
  endOfDay.setHours(23, 59, 59, 999)
  return endOfDay.getTime() >= now.getTime()
}
