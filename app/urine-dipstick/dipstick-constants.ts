/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 🧪 URINE DIPSTICK — the ten pads on a standard 10-parameter strip, and the color-block
 * values printed on the bottle. Ren, 2026-12-10: "let's add that as a tracker!"
 *
 * The values follow the common 10-parameter layout (the Multistix-10-SG-style chart most
 * generic URS-10 strips copy). Brands differ a little in their blocks, so the page always
 * says: read YOUR bottle's chart, at the time it says. We store the block you picked
 * (e.g. "trace", "1.020") as text, and show anything unfamiliar exactly as it was saved.
 *
 * Words on purpose: a block that isn't the bottom/normal one is "not negative", never
 * "abnormal". A strip is a screening read, and the number means something different for
 * every body (Ren's included). The doctor gets the reading; we don't diagnose it.
 *
 * Pure: no React, no "@/" imports, so the golden suite can test it with plain node.
 */

export type DipstickParamId =
  | 'leukocytes' | 'nitrite' | 'urobilinogen' | 'protein' | 'ph'
  | 'blood' | 'specificGravity' | 'ketones' | 'bilirubin' | 'glucose'

export interface DipstickBlock {
  /** What gets stored. Stable; never rename one (it's in people's data). */
  value: string
  /** What the person sees, with the bottle's units. */
  label: string
}

export interface DipstickParam {
  id: DipstickParamId
  name: string
  short: string
  emoji: string
  /** Bottom-to-top, in the order the bottle prints them. */
  blocks: DipstickBlock[]
  /** Blocks that are the expected/negative read. null = this pad is a measurement with no "negative" (pH, SG). */
  normal: string[] | null
}

// 📋 In the order most bottles list them (and the pads sit on the strip, read from the hand end).
export const DIPSTICK_PARAMS: readonly DipstickParam[] = [
  {
    id: 'leukocytes', name: 'Leukocytes', short: 'LEU', emoji: '⚪',
    blocks: [
      { value: 'negative', label: 'Negative' },
      { value: 'trace', label: 'Trace (~15 cells/µL)' },
      { value: 'small', label: 'Small + (~70)' },
      { value: 'moderate', label: 'Moderate ++ (~125)' },
      { value: 'large', label: 'Large +++ (~500)' },
    ],
    normal: ['negative'],
  },
  {
    id: 'nitrite', name: 'Nitrite', short: 'NIT', emoji: '🩷',
    blocks: [
      { value: 'negative', label: 'Negative' },
      { value: 'positive', label: 'Positive (any pink)' },
    ],
    normal: ['negative'],
  },
  {
    id: 'urobilinogen', name: 'Urobilinogen', short: 'URO', emoji: '🟠',
    blocks: [
      { value: '0.2', label: '0.2 mg/dL (normal)' },
      { value: '1', label: '1 mg/dL (normal)' },
      { value: '2', label: '2 mg/dL' },
      { value: '4', label: '4 mg/dL' },
      { value: '8', label: '8 mg/dL' },
    ],
    normal: ['0.2', '1'],
  },
  {
    id: 'protein', name: 'Protein', short: 'PRO', emoji: '🟢',
    blocks: [
      { value: 'negative', label: 'Negative' },
      { value: 'trace', label: 'Trace' },
      { value: '30', label: '30 mg/dL (+)' },
      { value: '100', label: '100 mg/dL (++)' },
      { value: '300', label: '300 mg/dL (+++)' },
      { value: '2000', label: '≥2000 mg/dL (++++)' },
    ],
    normal: ['negative'],
  },
  {
    id: 'ph', name: 'pH', short: 'pH', emoji: '⚖️',
    blocks: ['5.0', '6.0', '6.5', '7.0', '7.5', '8.0', '8.5'].map(v => ({ value: v, label: v })),
    normal: null,
  },
  {
    id: 'blood', name: 'Blood', short: 'BLO', emoji: '🩸',
    blocks: [
      { value: 'negative', label: 'Negative' },
      { value: 'trace-nonhemolyzed', label: 'Trace, non-hemolyzed (speckles)' },
      { value: 'moderate-nonhemolyzed', label: 'Moderate, non-hemolyzed (speckles)' },
      { value: 'trace-hemolyzed', label: 'Trace, hemolyzed (even color)' },
      { value: 'small', label: 'Small +' },
      { value: 'moderate', label: 'Moderate ++' },
      { value: 'large', label: 'Large +++' },
    ],
    normal: ['negative'],
  },
  {
    id: 'specificGravity', name: 'Specific gravity', short: 'SG', emoji: '💧',
    blocks: ['1.000', '1.005', '1.010', '1.015', '1.020', '1.025', '1.030'].map(v => ({ value: v, label: v })),
    normal: null,
  },
  {
    id: 'ketones', name: 'Ketones', short: 'KET', emoji: '🟣',
    blocks: [
      { value: 'negative', label: 'Negative' },
      { value: 'trace', label: 'Trace (5 mg/dL)' },
      { value: 'small', label: 'Small (15 mg/dL)' },
      { value: 'moderate', label: 'Moderate (40 mg/dL)' },
      { value: 'large-80', label: 'Large (80 mg/dL)' },
      { value: 'large-160', label: 'Large (160 mg/dL)' },
    ],
    normal: ['negative'],
  },
  {
    id: 'bilirubin', name: 'Bilirubin', short: 'BIL', emoji: '🟤',
    blocks: [
      { value: 'negative', label: 'Negative' },
      { value: 'small', label: 'Small +' },
      { value: 'moderate', label: 'Moderate ++' },
      { value: 'large', label: 'Large +++' },
    ],
    normal: ['negative'],
  },
  {
    id: 'glucose', name: 'Glucose', short: 'GLU', emoji: '🍬',
    blocks: [
      { value: 'negative', label: 'Negative' },
      { value: 'trace', label: 'Trace (100 mg/dL)' },
      { value: '250', label: '250 mg/dL (+)' },
      { value: '500', label: '500 mg/dL (++)' },
      { value: '1000', label: '1000 mg/dL (+++)' },
      { value: '2000', label: '≥2000 mg/dL (++++)' },
    ],
    normal: ['negative'],
  },
]

export const DIPSTICK_PARAM_IDS: readonly DipstickParamId[] = DIPSTICK_PARAMS.map(p => p.id)

export const getDipstickParam = (id: string): DipstickParam | undefined => DIPSTICK_PARAMS.find(p => p.id === id)

const norm = (v: unknown) => (typeof v === 'string' ? v.trim().toLowerCase() : typeof v === 'number' ? String(v) : '')

/** The block a stored value is, or undefined if it isn't one of the chart's (an AI or an older strip may have written its own words). */
export function findBlock(param: DipstickParam, stored: unknown): DipstickBlock | undefined {
  const s = norm(stored)
  if (!s) return undefined
  return param.blocks.find(b => b.value === s || b.label.toLowerCase() === s)
    // "1.02" and "1.020" are the same SG; "7" and "7.0" the same pH
    ?? (Number.isFinite(Number(s)) ? param.blocks.find(b => Number(b.value) === Number(s)) : undefined)
}

/** How a stored value reads on screen: the chart's label, or exactly what was saved. '' when blank. */
export function blockLabel(param: DipstickParam, stored: unknown): string {
  if (stored === null || stored === undefined || norm(stored) === '') return ''
  return findBlock(param, stored)?.label ?? String(stored)
}

/**
 * 'blank'        — this pad wasn't read (every pad is optional)
 * 'normal'       — the expected/negative block
 * 'not-negative' — any other block on the chart
 * 'reading'      — pH / SG: a measurement, no negative
 * 'unrecognised' — saved, but not a block on this chart: shown as-is, never guessed into one
 */
export type PadStatus = 'blank' | 'normal' | 'not-negative' | 'reading' | 'unrecognised'

export function padStatus(param: DipstickParam, stored: unknown): PadStatus {
  if (stored === null || stored === undefined || norm(stored) === '') return 'blank'
  const block = findBlock(param, stored)
  if (!block) return 'unrecognised'
  if (param.normal === null) return 'reading'
  return param.normal.includes(block.value) ? 'normal' : 'not-negative'
}

/** The pads on this entry that read something other than negative/normal. */
export function notNegativePads(entry: Record<string, unknown>): DipstickParam[] {
  return DIPSTICK_PARAMS.filter(p => padStatus(p, entry[p.id]) === 'not-negative')
}

/** How many pads were actually read on this strip (0-10). */
export function padsRead(entry: Record<string, unknown>): number {
  return DIPSTICK_PARAMS.filter(p => padStatus(p, entry[p.id]) !== 'blank').length
}

/**
 * 💧 What the specific-gravity pad usually says about how concentrated the urine was.
 * A plain description of the reading, not a verdict on anyone's hydration; the person's
 * own hydration note sits next to it.
 */
export function sgConcentration(stored: unknown): string {
  const n = Number(norm(stored))
  if (!norm(stored) || !Number.isFinite(n) || n < 1 || n > 1.04) return ''
  if (n <= 1.005) return 'very dilute'
  if (n >= 1.025) return 'concentrated'
  return 'mid-range'
}

/** Quick picks for the hydration note. The note itself is free text. */
export const HYDRATION_QUICK_NOTES = [
  'Drank a lot recently',
  'Normal fluids today',
  'Not much to drink today',
  'First morning urine',
  'After IV fluids',
  'After vomiting / diarrhea',
] as const

export const DIPSTICK_GOBLINISMS = [
  'Ten little pads, all accounted for. 🧪',
  'Strip read, science done, hands washed (we hope). 🧼',
  'The pee oracle has spoken. 🔮',
  'Logged. Your doctor gets the colors, not the guessing. 📋',
]
