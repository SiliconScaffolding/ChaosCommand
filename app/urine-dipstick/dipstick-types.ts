/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 🧪 One urine dipstick reading. Stored in daily_data as
 *   category 'tracker', subcategory 'urine-dipstick', content: { entries: DipstickEntry[] }
 * (the same shape as the bathroom tracker, so the AI Access read/add tools work on it).
 *
 * Every pad is OPTIONAL: a strip you only half-read is still worth logging, and a blank
 * pad shows as "not read", never as negative.
 */

export interface DipstickEntry {
  id: string
  date: string            // yyyy-MM-dd, the day it was read
  time: string            // HH:mm
  timestamp?: string

  // The ten pads: each is the block value from dipstick-constants (e.g. 'trace', '1.020').
  leukocytes?: string
  nitrite?: string
  urobilinogen?: string
  protein?: string
  ph?: string
  blood?: string
  specificGravity?: string
  ketones?: string
  bilirubin?: string
  glucose?: string

  /** Free text about fluids around the time of the strip ("first morning urine", "after IV fluids"). */
  hydrationNote?: string
  /** Brand / lot of the strips, if the person wants it (blocks differ a little by brand). */
  stripBrand?: string
  notes?: string
  photos?: string[]
  tags?: string[]

  createdAt?: string
  updatedAt?: string
  /** 'ai-mcp' when an AI added it through AI Access. */
  source?: string
}
