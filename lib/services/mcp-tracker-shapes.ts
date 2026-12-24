/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Lumen (Gemini)
 *
 * 🔌 mcp-tracker-shapes.ts — storage-shape registry for Chaos Command's MCP door.
 *
 * Not every tracker stores a day as `{ entries: [...] }`:
 *   • Row-per-entry trackers store one daily_data row per event under `<prefix>-<id>`
 *     (some JSON-stringified, some as plain objects).
 *   • `health/diabetes` stores a bare array `DiabetesEntry[]` per day.
 *   • `tracker/medication-adherence` stores `{ date, expected, taken }` per day.
 *
 * Keeping this table pure (zero "@/" imports) lets both `lib/mcp-bridge.ts` and the
 * Node golden suite share the exact same canonicalization, read-filter, and write logic
 * without migrating a single byte of existing user data.
 */

export interface RowPerEntrySpec {
  category: 'tracker' | 'user'
  subcategory: string
  /** Stored row subcategory is `${prefix}-${entry.id}`. */
  prefix: string
  /** True when the tracker page saves `JSON.stringify(entry)` into `content`. */
  stringify: boolean
  /** True when the tracker's UI expects an ISO `timestamp` field on each entry. */
  needsTimestamp?: boolean
  /** True when the tracker's UI expects a local `HH:mm` `time` field on each entry. */
  needsTime?: boolean
}

export const ROW_PER_ENTRY_TRACKERS: readonly RowPerEntrySpec[] = [
  { category: 'tracker', subcategory: 'hydration', prefix: 'hydration', stringify: true, needsTime: true },
  { category: 'tracker', subcategory: 'sleep', prefix: 'sleep', stringify: true },
  { category: 'tracker', subcategory: 'movement', prefix: 'movement', stringify: true, needsTime: true },
  { category: 'tracker', subcategory: 'sensory', prefix: 'sensory', stringify: true, needsTime: true },
  { category: 'tracker', subcategory: 'lines-tubes', prefix: 'lines-tubes', stringify: false, needsTimestamp: true },
  { category: 'tracker', subcategory: 'selfcare', prefix: 'selfcare', stringify: false, needsTime: true },
  { category: 'tracker', subcategory: 'gu', prefix: 'gu', stringify: false, needsTimestamp: true },
  { category: 'tracker', subcategory: 'ent', prefix: 'ent', stringify: false, needsTimestamp: true },
  { category: 'tracker', subcategory: 'thyroid', prefix: 'thyroid', stringify: false, needsTimestamp: true },
  { category: 'tracker', subcategory: 'adrenal', prefix: 'adrenal', stringify: false, needsTimestamp: true },
  { category: 'tracker', subcategory: 'postpartum', prefix: 'postpartum', stringify: false, needsTimestamp: true },
  { category: 'user', subcategory: 'missed-work', prefix: 'missed-work', stringify: true },
]

/**
 * Per-entry prefixes that should collapse to one row in `chaos_list_trackers` so
 * 100 individual rows don't bury the real tracker list, even though AI adds stay
 * disabled on them (managed through dedicated registries).
 */
export const READ_ONLY_PREFIX_TRACKERS: readonly { category: string; prefix: string; canonical: string }[] = [
  { category: 'tracker', prefix: 'medications', canonical: 'medications' },
  { category: 'user', prefix: 'medications', canonical: 'medications' },
  { category: 'user', prefix: 'employment-history', canonical: 'employment-history' },
  { category: 'user', prefix: 'disability-application', canonical: 'disability-application' },
  { category: 'user', prefix: 'providers', canonical: 'providers' },
  { category: 'user', prefix: 'appointments', canonical: 'appointments' },
]

export function findRowPerEntrySpec(category: string, subcategory: string): RowPerEntrySpec | undefined {
  return ROW_PER_ENTRY_TRACKERS.find(s => s.category === category && s.subcategory === subcategory)
}

export function isDiabetesTarget(category: string, subcategory: string): boolean {
  return category === 'health' && subcategory === 'diabetes'
}

export function isAdherenceTarget(category: string, subcategory: string): boolean {
  return category === 'tracker' && subcategory === 'medication-adherence'
}

/**
 * Collapse a raw DB `(category, subcategory)` into its canonical tracker name for
 * `chaos_list_trackers`. Prevents `hydration-hydration-1716...`, `lines-tubes-123`,
 * or `medications-<uuid>` from listing as hundreds of separate trackers.
 */
export function canonicalizeTrackerRow(
  category: string,
  subcategory: string,
): { category: string; subcategory: string; rowPerEntryAddable: boolean; specialAddable: boolean } {
  for (const spec of ROW_PER_ENTRY_TRACKERS) {
    if (
      category === spec.category &&
      (subcategory === spec.subcategory || subcategory.startsWith(`${spec.prefix}-`))
    ) {
      return { category: spec.category, subcategory: spec.subcategory, rowPerEntryAddable: true, specialAddable: false }
    }
  }
  for (const ro of READ_ONLY_PREFIX_TRACKERS) {
    if (
      category === ro.category &&
      (subcategory === ro.canonical || subcategory.startsWith(`${ro.prefix}-`))
    ) {
      return { category: ro.category, subcategory: ro.canonical, rowPerEntryAddable: false, specialAddable: false }
    }
  }
  if (isDiabetesTarget(category, subcategory) || isAdherenceTarget(category, subcategory)) {
    return { category, subcategory, rowPerEntryAddable: false, specialAddable: true }
  }
  return { category, subcategory, rowPerEntryAddable: false, specialAddable: false }
}

/**
 * Does a DB row match a `chaos_read_entries` `subcategory` filter?
 * Exact match always passes; for canonical prefix trackers (like `hydration`, `sleep`,
 * `lines-tubes`, `missed-work`, `medications`), also matches `${requested}-*`.
 */
export function matchesSubcategoryFilter(
  rowCategory: string,
  rowSubcategory: string,
  requestedSubcategory: string,
): boolean {
  if (rowSubcategory === requestedSubcategory) return true
  const canonical = canonicalizeTrackerRow(rowCategory, rowSubcategory)
  return canonical.subcategory === requestedSubcategory
}

/** Parse a single row-per-entry `content` (object or JSON string) into an entry object. */
export function parseRowEntryContent(content: unknown): Record<string, any> | null {
  if (!content) return null
  if (typeof content === 'string') {
    try {
      const parsed = JSON.parse(content)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
    } catch {
      return null
    }
  }
  if (typeof content === 'object' && !Array.isArray(content)) {
    return content as Record<string, any>
  }
  return null
}

/** Parse a diabetes day row's `content` (bare array, or legacy JSON string) into entries. */
export function parseDiabetesRowContent(content: unknown): Record<string, any>[] {
  if (!content) return []
  let raw = content
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw) } catch { return [] }
  }
  if (Array.isArray(raw)) {
    return raw.filter((e): e is Record<string, any> => Boolean(e) && typeof e === 'object' && !Array.isArray(e))
  }
  return []
}

/** Build a clean diabetes entry ready to append to `health/diabetes`. */
export function buildDiabetesEntry(
  date: string,
  entry: Record<string, any>,
  nowIso: string,
  fallbackTimeHHmm: string,
  id: string,
): Record<string, any> {
  const { id: _ignoredId, source: _ignoredSource, ...fields } = entry
  const timeStr =
    typeof fields.entry_time === 'string' && fields.entry_time.trim()
      ? fields.entry_time.trim()
      : fallbackTimeHHmm
  return {
    ...fields,
    id,
    user_id: typeof fields.user_id === 'string' && fields.user_id ? fields.user_id : 'default',
    entry_date: date,
    entry_time: timeStr,
    created_at: typeof fields.created_at === 'string' && fields.created_at ? fields.created_at : nowIso,
    source: 'ai-mcp',
  }
}

export interface AdherenceExpectedItem {
  id: string
  name: string
  dose?: string
  time?: string
}

export interface AdherenceDayContent {
  date: string
  expected: AdherenceExpectedItem[]
  taken: Record<string, string>
}

/**
 * Merge a single AI-logged medication dose into a day's `{ date, expected, taken }`
 * adherence record without overwriting any other doses already logged that day.
 */
export function mergeAdherenceDose(
  existingContent: unknown,
  date: string,
  entry: Record<string, any>,
  nowIso: string,
  matchedMed?: { id: string; name: string; dose?: string; time?: string },
): { content: AdherenceDayContent; doseKey: string; displayName: string; takenAt: string } {
  let base: AdherenceDayContent = { date, expected: [], taken: {} }
  if (existingContent) {
    try {
      const parsed = typeof existingContent === 'string' ? JSON.parse(existingContent) : existingContent
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        base = {
          date: typeof parsed.date === 'string' ? parsed.date : date,
          expected: Array.isArray(parsed.expected) ? [...parsed.expected] : [],
          taken: parsed.taken && typeof parsed.taken === 'object' ? { ...parsed.taken } : {},
        }
      }
    } catch { /* start from clean empty day */ }
  }

  const rawName = typeof entry.medicationName === 'string' ? entry.medicationName.trim() : ''
  const doseStr = typeof entry.dose === 'string' && entry.dose.trim() ? entry.dose.trim() : matchedMed?.dose
  const timeStr = typeof entry.time === 'string' && entry.time.trim() ? entry.time.trim() : matchedMed?.time
  const displayBase = matchedMed?.name || rawName
  const doseKey = matchedMed
    ? (timeStr && matchedMed.time ? `${matchedMed.id}@${timeStr}` : matchedMed.id)
    : `mcp-med-${displayBase.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'dose'}${timeStr ? `@${timeStr}` : ''}`
  const displayName = timeStr && doseKey.includes('@') ? `${displayBase} (${timeStr})` : displayBase

  const takenAt =
    typeof entry.takenAt === 'string' && entry.takenAt.trim()
      ? entry.takenAt.trim()
      : nowIso

  if (!base.expected.some(e => e.id === doseKey)) {
    base.expected.push({
      id: doseKey,
      name: displayName,
      ...(doseStr ? { dose: doseStr } : {}),
      ...(timeStr ? { time: timeStr } : {}),
    })
  }
  base.taken[doseKey] = takenAt

  return { content: base, doseKey, displayName, takenAt }
}
