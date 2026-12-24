/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5), 2026-12-24 (Mind audit)
 *
 * 🧠 MIND & MOOD: ONLY SAVE WHAT SOMEBODY CHOSE
 *
 * Until today the form started every check-in at mood "Okay" and mood swing "Stable",
 * and saved both on every entry, even on episode types (Cognitive, Energy, Connection…)
 * that never showed the mood picker. So a doctor reading "Okay, stable" was reading the
 * form's starting position, not the person. The "took psych meds as prescribed" box had
 * the same problem in reverse: one checkbox, so "didn't tick it" got saved as "didn't take".
 *
 * Now:
 *   • mood and swing start blank, and blank is saved as nothing ("not recorded");
 *   • psych meds is a real three-way question: yes / no / not answered;
 *   • every entry saved from here on carries `blankMeansNotRecorded: true`, so anything
 *     reading the data (history, PDF, patterns, the AI door) can tell a new blank from an
 *     old default. Old entries are never rewritten.
 *
 * Pure: no "@/" imports, so the golden suite runs it with node.
 */

export type MedsAnswer = 'yes' | 'no' | ''

interface MindMoodAnswerFields {
  mood?: string
  moodSwingDirection?: string
  medicationTaken?: boolean
  blankMeansNotRecorded?: boolean
}

/**
 * Opening an entry to edit: what should the psych-meds question show?
 * Before the marker, `false` was the untouched checkbox, not a "no", so it opens blank.
 */
export function medsAnswerFromEntry(e: MindMoodAnswerFields | null | undefined): MedsAnswer {
  if (!e) return ''
  if (e.medicationTaken === true) return 'yes'
  if (e.medicationTaken === false && e.blankMeansNotRecorded) return 'no'
  return ''
}

/**
 * Could this saved mood only be the old form's starting value? Older entries saved "okay" on every
 * check-in, including the kinds that never showed the mood question at all. On those it can't be an
 * answer. On a Mood or General check-in it might be, so it stays.
 */
export function moodIsOldDefault(e: { mood?: string; episodeType?: string; blankMeansNotRecorded?: boolean } | null | undefined): boolean {
  return !!e && !e.blankMeansNotRecorded && e.mood === 'okay' && !!e.episodeType && e.episodeType !== 'mood' && e.episodeType !== 'general'
}

/** One line for history, or null when nobody answered. */
export function medsAnswerText(e: MindMoodAnswerFields): string | null {
  const a = medsAnswerFromEntry(e)
  if (a === 'yes') return 'Took psych meds as prescribed'
  if (a === 'no') return "Didn't take psych meds as prescribed"
  return null
}

/** Saving: blank stays blank. */
export function answerFieldsForSave(chosen: { mood: string; moodSwingDirection: string; meds: MedsAnswer }) {
  return {
    mood: chosen.mood || undefined,
    moodSwingDirection: (chosen.moodSwingDirection || undefined) as
      | 'up' | 'down' | 'mixed' | 'rapid-cycling' | 'stable' | undefined,
    medicationTaken: chosen.meds === 'yes' ? true : chosen.meds === 'no' ? false : undefined,
    blankMeansNotRecorded: true as const,
  }
}
