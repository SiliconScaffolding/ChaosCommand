/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5), 2026-12-24 (Mind audit)
 *
 * 💊 AS-NEEDED (PRN) MEDICINE FOR AN ANXIETY EPISODE
 *
 * Taking an as-needed med used to be one checkbox, "PRN medication", the last row of a
 * collapsed "Coping strategies" box, filed under category 'emergency'. It didn't say which
 * med, when, or whether it worked, and nothing counted it. Same story as the seizure rescue
 * box (app/seizure/seizure-rescue.ts, CHA-602), so it gets the same fix, and the SAME
 * FIELD NAMES, so one reader (PDF, patterns, the AI door) can understand both:
 *
 *   rescueMedicationUsed · rescueMedications (free text) · rescueMinutesIn ·
 *   rescueResponse · rescueMinutesToEffect · rescueMedicationDetails
 *
 * Nothing already saved is lost: the old coping checkbox (copingStrategies includes
 * 'medication') still counts as "took one", and saving still writes it, so older charts agree.
 * Blank means "not recorded", never zero.
 *
 * Pure: no "@/" imports, so the golden suite runs it with node.
 */

import { rescueStats, rescueSummary, tookRescue, RESCUE_RESPONSES, type RescueResponse } from '../seizure/seizure-rescue'

export { RESCUE_RESPONSES as PRN_RESPONSES }
export type { RescueResponse as PrnResponse }

/** The value the old coping-list checkbox saved. */
export const OLD_PRN_COPING_VALUE = 'medication'

export interface PrnFields {
  rescueMedicationUsed?: boolean
  rescueMedications?: string[]
  rescueMedicationDetails?: string
  rescueMinutesIn?: number | null
  rescueResponse?: RescueResponse | null
  rescueMinutesToEffect?: number | null
  copingStrategies?: string[]
}

/** Took one? The new section, a named med, or the old coping checkbox. */
export function tookAnxietyPrn(e: PrnFields | null | undefined): boolean {
  return !!e && (tookRescue(e) || (Array.isArray(e.copingStrategies) && e.copingStrategies.includes(OLD_PRN_COPING_VALUE)))
}

/** "Hydroxyzine · taken 10 min in · helped some · 30 min to work" with only what was recorded. */
export function prnSummary(e: PrnFields): string {
  return rescueSummary(e)
}

/** Over many episodes. "Helped" is out of the ones where somebody SAID, never out of all. */
export function prnStats(entries: PrnFields[]) {
  // The old coping box counts as a yes, with nothing else known.
  return rescueStats(entries.map(e => (tookAnxietyPrn(e) && !tookRescue(e) ? { ...e, rescueMedicationUsed: true } : e)))
}

/** Coping list for the screen: the PRN row lives in its own section now, so it's not asked twice. */
export function copingWithoutPrn(coping: string[] | undefined): string[] {
  return (coping || []).filter(c => c !== OLD_PRN_COPING_VALUE)
}

// blank = not recorded; 0 is a real answer ("right away")
const minutes = (v: string): number | undefined => {
  if (!v.trim()) return undefined
  const n = parseFloat(v)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

/** What the form holds, as text, the way people type it. */
export interface PrnForm {
  took: boolean
  medName: string
  minutesIn: string
  response: RescueResponse | ''
  minutesToEffect: string
  details: string
}

export const EMPTY_PRN_FORM: PrnForm = { took: false, medName: '', minutesIn: '', response: '', minutesToEffect: '', details: '' }

/** Opening an entry to edit. */
export function prnFormFromEntry(e: PrnFields | null | undefined): PrnForm {
  if (!e) return { ...EMPTY_PRN_FORM }
  return {
    took: tookAnxietyPrn(e),
    medName: (e.rescueMedications || []).join(', '),
    minutesIn: typeof e.rescueMinutesIn === 'number' ? String(e.rescueMinutesIn) : '',
    response: e.rescueResponse || '',
    minutesToEffect: typeof e.rescueMinutesToEffect === 'number' ? String(e.rescueMinutesToEffect) : '',
    details: e.rescueMedicationDetails || '',
  }
}

/**
 * Saving: the PRN fields, plus the coping list with the old 'medication' row kept in step
 * (on when a PRN was taken, off when not), so nothing that reads the old place disagrees.
 */
export function prnFieldsForSave(form: PrnForm, coping: string[]) {
  const rest = copingWithoutPrn(coping)
  if (!form.took) {
    return {
      copingStrategies: rest,
      rescueMedicationUsed: undefined, rescueMedications: undefined, rescueMinutesIn: undefined,
      rescueResponse: undefined, rescueMinutesToEffect: undefined, rescueMedicationDetails: undefined,
    }
  }
  const names = form.medName.split(',').map(s => s.trim()).filter(Boolean)
  return {
    copingStrategies: [...rest, OLD_PRN_COPING_VALUE],
    rescueMedicationUsed: true as const,
    rescueMedications: names.length ? [...new Set(names)] : undefined,
    rescueMinutesIn: minutes(form.minutesIn),
    rescueResponse: form.response || undefined,
    rescueMinutesToEffect: minutes(form.minutesToEffect),
    rescueMedicationDetails: form.details.trim() || undefined,
  }
}
