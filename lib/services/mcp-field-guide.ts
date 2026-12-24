/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * 📖 mcp-field-guide.ts: the little guidebook at the AI door.
 *
 * An AI adding an entry copies the shape of an older one. That works until the app grows a
 * new question: no older entry has the field, so no AI ever learns it exists, and "I took my
 * lorazepam" ends up in the notes. This says, per tracker, which fields are there and what may
 * go in them. chaos_list_trackers hands it out, and add/update check against it.
 *
 * 🧭 The one rule that matters most: only what the person SAID. Everything here is optional,
 * and leaving a field out is always right when they didn't say.
 *
 * Adding a tracker? One more block in GUIDES. Pure: no "@/" imports, so the golden suite runs it.
 */

type FieldRule =
  | { kind: 'number'; min?: number; max?: number; about: string }
  | { kind: 'choice'; options: readonly string[]; about: string }
  | { kind: 'list'; suggestions?: readonly string[]; about: string }
  | { kind: 'text'; about: string }
  | { kind: 'yes'; about: string }

export interface TrackerGuide {
  about: string
  fields: Record<string, FieldRule>
}

export const GUIDES: Record<string, TrackerGuide> = {
  weather: {
    about:
      'What the weather was, and (only if they said) how it affected them. Never assume weather caused anything. ' +
      'If you look the weather up yourself, use a place the user gave you for this, and put the readings and the change since yesterday in description.',
    fields: {
      weatherTypes: { kind: 'list', suggestions: ['Sunny', 'Cloudy', 'Rainy', 'Stormy', 'Snowy', 'Humid', 'Dry', 'High Pressure', 'Low Pressure', 'Pressure Swings'], about: 'What it was like' },
      impact: { kind: 'number', min: 1, max: 10, about: 'How much it affected THEM, 1 to 10, their number. Leave out if they did not say.' },
      description: { kind: 'text', about: 'Temperature, humidity, pressure, and each change since yesterday; and anything they said' },
    },
  },
  seizure: {
    about:
      'One episode per entry. Every field is optional: leave out whatever the user did not tell you, and never guess a time, a dose or whether something helped. ' +
      'If they are having an episode right now, do not make them answer questions; log what they said, and fill in the rest later with chaos_update_entry.',
    fields: {
      timestamp: { kind: 'text', about: 'When it started, ISO date and time. Leave out if unknown.' },
      episodeType: { kind: 'choice', options: ['focal-aware', 'focal-impaired', 'tonic-clonic', 'absence', 'myoclonic', 'atonic', 'autonomic', 'general'], about: "'general' when the user didn't say which kind" },
      durationMinutes: { kind: 'number', min: 0, about: 'How long it lasted, in minutes' },
      symptoms: { kind: 'list', about: 'What happened during it' },
      postSeizureSymptoms: { kind: 'list', about: 'How they felt after' },
      symptomSeverity: { kind: 'number', min: 1, max: 10, about: "The user's own 1 to 10" },
      rescueMedicationUsed: { kind: 'yes', about: 'true if they took something to stop or ease it. Not an emergency flag: lorazepam at home counts.' },
      rescueMedications: { kind: 'list', suggestions: ['Lorazepam (Ativan)', 'Clonazepam (Klonopin)', 'Diazepam (Valtoco, Diastat)', 'Midazolam (Nayzilam)', 'Migraine rescue (Nurtec, a triptan)', 'Ondansetron (Zofran)'], about: 'Which one(s). Use these spellings when they fit; anything else is fine too.' },
      rescueMinutesIn: { kind: 'number', min: 0, about: 'Minutes after it started that they took it. 0 = right away.' },
      rescueResponse: { kind: 'choice', options: ['stopped', 'partial', 'none', 'unsure'], about: 'Did it help?' },
      rescueMinutesToEffect: { kind: 'number', min: 0, about: 'Minutes from taking it until it worked' },
      rescueMedicationDetails: { kind: 'text', about: 'Dose, how it was taken, anything else' },
      triggers: { kind: 'list', suggestions: ['Stress', 'Sleep Deprivation', 'Flashing Lights', 'Screens or Things Moving', 'Alcohol', 'Illness/Fever', 'Hormonal Changes', 'Dehydration', 'Low Blood Sugar', 'Caffeine', 'Loud Noises', 'Strong Smells', 'Heat/Overheating', 'Physical Exhaustion', 'Emotional Upset', 'Recent Med Change', 'Missed Medication'], about: "What came before, if they said. Type your own rather than picking the closest wrong one: movement on a screen is not 'Flashing Lights'." },
      missedMedicationDetails: { kind: 'text', about: "Which dose was missed and how late (also put 'Missed Medication' in triggers)" },
      hoursOfSleepLastNight: { kind: 'number', min: 0, max: 24, about: 'Hours of sleep the night before' },
      notes: { kind: 'text', about: 'Anything else, in their words' },
    },
  },
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Plain-English problems with the fields we know about. Unknown fields pass: older entries have plenty. */
export function checkAgainstGuide(subcategory: string, fields: Record<string, any>): string[] {
  const guide = Object.prototype.hasOwnProperty.call(GUIDES, subcategory) ? GUIDES[subcategory] : undefined
  if (!guide) return []
  const problems: string[] = []
  for (const [name, value] of Object.entries(fields)) {
    const rule = Object.prototype.hasOwnProperty.call(guide.fields, name) ? guide.fields[name] : undefined
    if (!rule || value === null || value === undefined) continue
    if (rule.kind === 'number') {
      const range = rule.max !== undefined ? ` from ${rule.min} to ${rule.max}` : rule.min !== undefined ? ` of ${rule.min} or more` : ''
      if (!isNum(value) || (rule.min !== undefined && value < rule.min) || (rule.max !== undefined && value > rule.max)) {
        problems.push(`"${name}" must be a number${range}, or left out, not ${JSON.stringify(value)}.`)
      }
    } else if (rule.kind === 'choice') {
      if (!rule.options.includes(value)) problems.push(`"${name}" must be one of ${rule.options.join(', ')}, or left out, not ${JSON.stringify(value)}.`)
    } else if (rule.kind === 'list') {
      if (!Array.isArray(value) || value.some(v => typeof v !== 'string' || !v.trim())) problems.push(`"${name}" must be a list of words, like ["${rule.suggestions?.[0] ?? 'one thing'}"].`)
    } else if (rule.kind === 'yes') {
      if (typeof value !== 'boolean') problems.push(`"${name}" must be true or false, or left out.`)
    } else if (typeof value !== 'string') {
      problems.push(`"${name}" must be text, or left out.`)
    }
  }
  return problems
}
