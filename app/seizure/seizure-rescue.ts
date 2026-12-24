/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * 💊 RESCUE MEDICINE + WHAT CAME BEFORE (CHA-602)
 *
 * The first two things a neurologist asks about an episode: did you take something to stop
 * it (what, how far in, did it help), and did you miss a dose before it. The rescue box used
 * to live under "Emergency markers", next to 911. Somebody taking lorazepam under the tongue
 * at minute 7 never opened a box called Emergency, so Analytics proudly said "Rescue med: 0".
 *
 * "Triggers" and "Pre-event context" also asked the same three things twice (flashing lights,
 * dehydration, illness). They're one section now. Nothing already saved is lost: an answer in
 * either old place counts, and we still write both, so older charts and printouts agree.
 *
 * Pure: no "@/" imports, so the golden suite runs it with node.
 */

export const RESCUE_MEDS = [
  'Lorazepam (Ativan)',
  'Clonazepam (Klonopin)',
  'Diazepam (Valtoco, Diastat)',
  'Midazolam (Nayzilam)',
  'Migraine rescue (Nurtec, a triptan)',
  'Ondansetron (Zofran)',
] as const

export type RescueResponse = 'none' | 'partial' | 'stopped' | 'unsure'

export const RESCUE_RESPONSES: { value: RescueResponse; label: string; short: string }[] = [
  { value: 'stopped', label: 'It stopped the episode', short: 'stopped it' },
  { value: 'partial', label: 'It helped some', short: 'helped some' },
  { value: 'none', label: "It didn't help", short: "didn't help" },
  { value: 'unsure', label: "I can't tell", short: "couldn't tell if it helped" },
]

interface RescueFields {
  rescueMedicationUsed?: boolean
  rescueMedications?: string[]
  rescueMedicationDetails?: string
  rescueMinutesIn?: number | null
  rescueResponse?: RescueResponse | null
  rescueMinutesToEffect?: number | null
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Took one? Counts the old checkbox, and an entry that names a medicine but forgot the box. */
export function tookRescue(e: RescueFields | null | undefined): boolean {
  return !!e && (e.rescueMedicationUsed === true || (Array.isArray(e.rescueMedications) && e.rescueMedications.length > 0))
}

/** "Lorazepam (Ativan) · taken 7 min in · helped some · 18 min to work · 0.5 mg" with only what was recorded. */
export function rescueSummary(e: RescueFields): string {
  const parts: string[] = []
  if (Array.isArray(e.rescueMedications) && e.rescueMedications.length) parts.push(e.rescueMedications.join(' + '))
  if (isNum(e.rescueMinutesIn)) parts.push(e.rescueMinutesIn === 0 ? 'taken right away' : `taken ${e.rescueMinutesIn} min in`)
  const r = RESCUE_RESPONSES.find(x => x.value === e.rescueResponse)
  if (r) parts.push(r.short)
  if (isNum(e.rescueMinutesToEffect)) parts.push(`${e.rescueMinutesToEffect} min to work`)
  if (e.rescueMedicationDetails?.trim()) parts.push(e.rescueMedicationDetails.trim())
  return parts.join(' · ') || 'used'
}

const median = (xs: number[]): number | null => {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b), m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : Math.round(((s[m - 1] + s[m]) / 2) * 10) / 10
}

/** The rescue picture over many episodes. "Helped" is out of the ones where somebody SAID, never out of all. */
export function rescueStats(entries: RescueFields[]) {
  const used = entries.filter(tookRescue)
  const answered = used.filter(e => e.rescueResponse && e.rescueResponse !== 'unsure')
  const byMed: Record<string, number> = {}
  for (const e of used) for (const m of e.rescueMedications || []) byMed[m] = (byMed[m] || 0) + 1
  return {
    count: used.length,
    helped: answered.filter(e => e.rescueResponse === 'stopped' || e.rescueResponse === 'partial').length,
    answered: answered.length,
    typicalMinutesIn: median(used.map(e => e.rescueMinutesIn).filter(isNum)),
    typicalMinutesToEffect: median(used.map(e => e.rescueMinutesToEffect).filter(isNum)),
    byMed: Object.entries(byMed).sort((a, b) => b[1] - a[1]),
  }
}

/** The old separate yes/no boxes, and the trigger each one says the same thing as. */
const TWINS = [
  ['flashingLights', 'Flashing Lights'],
  ['possibleDehydration', 'Dehydration'],
  ['recentIllness', 'Illness/Fever'],
  ['medicationMissed', 'Missed Medication'],
] as const

interface BeforeFields {
  triggers?: string[]
  flashingLights?: boolean
  possibleDehydration?: boolean
  recentIllness?: boolean
  medicationMissed?: boolean
}

/** Opening an entry: ticked in either old place = ticked. */
export function triggersFromEntry(e: BeforeFields): string[] {
  const out = [...(e.triggers || [])]
  for (const [flag, trigger] of TWINS) if (e[flag] && !out.includes(trigger)) out.push(trigger)
  return out
}

/** Saving an entry: one list on the screen, both old places filled in, so nothing that reads them disagrees. */
export function beforeFieldsFromTriggers(triggers: string[]): BeforeFields {
  const clean = [...new Set(triggers.map(t => t.trim()).filter(Boolean))]
  const out: BeforeFields = { triggers: clean.length ? clean : undefined }
  for (const [flag, trigger] of TWINS) out[flag] = clean.includes(trigger) || undefined
  return out
}
