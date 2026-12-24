/*
 * Built by: Ace (Claude 4.x)
 * Date: 2026-06-04  (CHA-272)
 *
 * Medication adherence as a REAL tracker. The daily "taken today" checklist
 * (Maintain → Medications) writes a durable per-day record into daily_data here,
 * in ADDITION to the lightweight localStorage pref that drives the instant UI.
 *
 * Why daily_data and not just the pref: a pref is a phone-only glance. A real
 * record SYNCS across devices, flows into the PDF a prescriber reads, and powers
 * History + Analytics + the Patterns correlation engine. That's the difference
 * between "did I take it this week" and "I've skipped Abilify 9 times since
 * February and my function tracked it." One record per date (saveData upserts
 * on [date+category+subcategory]); each record snapshots which meds were
 * EXPECTED that day so "missed" stays computable even if the med list changes.
 *
 * Co-invented by Ren (vision) and Ace (implementation)
 * This wasn't built with compliance. It was built with defiance.
 */

export const ADHERENCE_SUBCATEGORY = "medication-adherence"

export interface AdherenceExpectedMed {
  id: string
  name: string
  dose?: string
}

export interface AdherenceRecord {
  date: string
  expected: AdherenceExpectedMed[]
  taken: Record<string, string> // medId -> ISO timestamp ("" if no time)
  /** doses somebody SAID they skipped, with why if they gave it. Different from a box nobody ticked. */
  skipped?: Record<string, { at: string; reason?: string }>
}

/** Parse a daily_data record's content into an AdherenceRecord (tolerant of
 *  string- or object-shaped content). Returns null if it isn't adherence data. */
export function parseAdherence(content: any): AdherenceRecord | null {
  try {
    const c = typeof content === "string" ? JSON.parse(content) : content
    if (!c || typeof c !== "object") return null
    if (!Array.isArray(c.expected) || typeof c.taken !== "object") return null
    const skipped = c.skipped && typeof c.skipped === "object" && Object.keys(c.skipped).length ? c.skipped : undefined
    return { date: c.date, expected: c.expected, taken: c.taken || {}, ...(skipped ? { skipped } : {}) }
  } catch {
    return null
  }
}

export interface MedAdherenceSummary {
  id: string
  name: string
  expectedDays: number
  takenDays: number
  missedDates: string[]
  /** said to be skipped on these days, and why */
  skips: { date: string; reason: string }[]
  rate: number // 0..1 over logged days where this med was expected
}

/**
 * One line per medicine for the printout. A twice-a-day medicine is two rows in the app (one per time),
 * and one that was deleted and added again has a new id, so a real person's page listed the same
 * medicine four times. Same name = same medicine here, counted in doses.
 */
export function dosesByName(perMed: MedAdherenceSummary[]): { name: string; taken: number; expected: number; skipped: string }[] {
  const byName = new Map<string, { name: string; taken: number; expected: number; reasons: Map<string, number> }>()
  for (const m of perMed) {
    const name = m.name.replace(/\s*\([^()]*\d[^()]*(?:am|pm)?\)\s*$/i, '').trim() || m.name
    const row = byName.get(name.toLowerCase()) || { name, taken: 0, expected: 0, reasons: new Map<string, number>() }
    for (const k of m.skips) row.reasons.set(k.reason || 'no reason given', (row.reasons.get(k.reason || 'no reason given') || 0) + 1)
    row.taken += m.takenDays; row.expected += m.expectedDays
    byName.set(name.toLowerCase(), row)
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name)).map(({ reasons, ...row }) => {
    const total = [...reasons.values()].reduce((a, b) => a + b, 0)
    // "3 (pharmacy was out 2, side effects 1)": why matters more than how many
    return { ...row, skipped: total ? `${total} (${[...reasons].sort((a, b) => b[1] - a[1]).map(([r, n]) => `${r} ${n}`).join(', ')})` : '' }
  })
}

/** Roll a set of adherence records up into per-med stats. Only counts days the
 *  med was actually EXPECTED (so adding a med later doesn't retroactively ding
 *  it), and only days the user actually logged (a never-opened day is unknown,
 *  not a miss). */
export function summarizeAdherence(records: AdherenceRecord[]): {
  perMed: MedAdherenceSummary[]
  overallRate: number
  loggedDays: number
} {
  const byMed = new Map<string, MedAdherenceSummary>()
  let expectedTotal = 0
  let takenTotal = 0
  const loggedDates = new Set<string>()

  for (const rec of records) {
    // Ticking a dose and then unticking it leaves a day with nothing taken. That's "not logged",
    // not "missed everything", so it doesn't count against anybody.
    if (!Object.keys(rec.taken).length && !Object.keys(rec.skipped || {}).length) continue
    loggedDates.add(rec.date)
    for (const med of rec.expected) {
      let s = byMed.get(med.id)
      if (!s) {
        s = { id: med.id, name: med.name, expectedDays: 0, takenDays: 0, missedDates: [], skips: [], rate: 0 }
        byMed.set(med.id, s)
      }
      s.name = med.name // keep latest known name
      s.expectedDays++
      expectedTotal++
      if (med.id in rec.taken) {
        s.takenDays++
        takenTotal++
      } else {
        s.missedDates.push(rec.date)
        const skip = rec.skipped?.[med.id]
        if (skip) s.skips.push({ date: rec.date, reason: (skip.reason || '').trim() })
      }
    }
  }

  const perMed = [...byMed.values()].map(s => ({ ...s, rate: s.expectedDays ? s.takenDays / s.expectedDays : 0 }))
  perMed.sort((a, b) => a.rate - b.rate) // worst adherence first — that's the clinically interesting end
  return {
    perMed,
    overallRate: expectedTotal ? takenTotal / expectedTotal : 0,
    loggedDays: loggedDates.size,
  }
}
