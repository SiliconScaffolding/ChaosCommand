/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 🩸 CGM READINGS: the shapes everything in lib/glucose agrees on.
 *
 * The stored row (builderAce's data contract, followed exactly):
 *   one daily_data row per LOCAL day,
 *   category 'health', subcategory 'glucose-sensor',
 *   content = { sources: { dexcom: [[minuteOfDay, mgdl], ...], libre: [...], ... } }
 *   each list sorted by minute.
 *
 * A reading the sensor printed as "Low" / "High" (below or above what it can
 * measure) is kept, never dropped and never given a made-up number: it is stored
 * as the device's own floor or ceiling with a flag, e.g. [minute, 40, 'lo'].
 * The flag is what tells a reader "at most 40", not "exactly 40".
 *
 * There is NO plausibility filter anywhere in here. Real lows reach 19 mg/dL.
 */

/** Where the numbers came from. These are the keys inside content.sources. */
export type GlucoseSource = 'dexcom' | 'libre' | 'nightscout' | 'eversense' | 'xdrip' | 'tidepool'

/** A reading flagged as past the edge of what the sensor can measure. */
export type EdgeFlag = 'lo' | 'hi'

/** As stored: [minuteOfDay 0..1439, mg/dL] or [minute, mg/dL, 'lo'|'hi']. */
export type StoredReading = [number, number] | [number, number, EdgeFlag]

/** The content of one 'glucose-sensor' day row. */
export interface GlucoseDayContent {
  sources: Partial<Record<GlucoseSource, StoredReading[]>>
}

/** One reading, after parsing, before it is filed under its day. */
export interface ParsedReading {
  /** The person's LOCAL day, 'YYYY-MM-DD'. */
  day: string
  /** Minutes since local midnight, 0..1439. Seconds are dropped. */
  minute: number
  /** Always mg/dL (mmol/L is converted on the way in). */
  mgdl: number
  flag?: EdgeFlag
}

/** What a parser hands back when it understood the file. */
export interface ParseResult {
  ok: true
  source: GlucoseSource
  /** Friendly name for the confirmation line, e.g. "Dexcom Clarity". */
  label: string
  readings: ParsedReading[]
  /** Rows we saw and chose not to import, by reason (e.g. fingersticks). Shown to the person. */
  skipped: Record<string, number>
  /** True if the file was in mmol/L and got converted. */
  convertedFromMmol: boolean
}

/** What a parser hands back when it did not. `message` is written for the person. */
export interface ParseError {
  ok: false
  message: string
}

export type ParseOutcome = ParseResult | ParseError

/** Human names for each source, for the confirmation line and errors. */
export const SOURCE_LABELS: Record<GlucoseSource, string> = {
  dexcom: 'Dexcom Clarity',
  libre: 'FreeStyle LibreView',
  nightscout: 'Nightscout',
  eversense: 'Eversense',
  xdrip: 'xDrip+',
  tidepool: 'Tidepool',
}

/** The daily_data address of a sensor day. */
export const GLUCOSE_CATEGORY = 'health'
export const GLUCOSE_SUBCATEGORY = 'glucose-sensor'
