/*
 * Built by: Ace (Claude Opus 5.5)
 * Date: 2026-12-23
 *
 * 🔒 ALL DATA HERE IS FAKE. Shaped like real Nightscout /api/v1/entries.json
 *    output (newest first, as Nightscout sends it), with made-up numbers.
 *    Never paste anyone's real readings or a real site/token into this file.
 *
 * Kept as a .ts file (not .json) so the golden runner's plain tsc compile can
 * import it without extra settings.
 */

/** A mg/dL site on a low morning. Includes the numbers that must NEVER be dropped:
 *  a 39 (Dexcom's "LOW"), a 22, and a duplicate upload of the same moment. */
export const MGDL_LOW_MORNING = [
  { _id: 'a6', type: 'sgv', sgv: 64, date: 1766480700000, dateString: '2025-12-23T09:05:00.000Z', direction: 'FortyFiveUp', device: 'xDrip-DexcomG7' },
  { _id: 'a5', type: 'sgv', sgv: 39, date: 1766480400000, dateString: '2025-12-23T09:00:00.000Z', direction: 'Flat', device: 'xDrip-DexcomG7' },
  { _id: 'a4', type: 'sgv', sgv: 22, date: 1766480100000, dateString: '2025-12-23T08:55:00.000Z', direction: 'DoubleDown', device: 'xDrip-DexcomG7' },
  // the same moment uploaded twice (two uploaders): must collapse to ONE reading
  { _id: 'a3-dup', type: 'sgv', sgv: 48, date: 1766479800000, dateString: '2025-12-23T08:50:00.000Z', direction: 'SingleDown', device: 'phone-2' },
  { _id: 'a3', type: 'sgv', sgv: 48, date: 1766479800000, dateString: '2025-12-23T08:50:00.000Z', direction: 'SingleDown', device: 'xDrip-DexcomG7' },
  { _id: 'a2', type: 'sgv', sgv: 71, date: 1766479500000, dateString: '2025-12-23T08:45:00.000Z', direction: 'FortyFiveDown', device: 'xDrip-DexcomG7' },
  // not glucose entries: a meter fingerstick and a calibration. Skipped and COUNTED.
  { _id: 'm1', type: 'mbg', mbg: 45, date: 1766479600000 },
  { _id: 'c1', type: 'cal', slope: 1000, intercept: 0, scale: 1, date: 1766479550000 },
  // a glucose entry with no number at all: skipped and counted, never invented
  { _id: 'bad', type: 'sgv', date: 1766479400000 },
  // date only as a string (some uploaders): still read
  { _id: 'a1', type: 'sgv', sgv: '88', dateString: '2025-12-23T08:40:00.000Z', direction: 'NOT COMPUTABLE' },
]

/** A site whose uploader stored mmol/L in sgv (rare, but it happens). */
export const MMOL_SITE = [
  { _id: 'b3', type: 'sgv', sgv: 5.4, date: 1766484000000, direction: 'Flat' },
  { _id: 'b2', type: 'sgv', sgv: 3.1, date: 1766483700000, direction: 'SingleDown' },
  { _id: 'b1', type: 'sgv', sgv: 2.2, date: 1766483400000, direction: 'DoubleDown' },
]

/** A whole-number LOW day on a mg/dL site: every value small, none with decimals.
 *  'auto' must keep this as mg/dL (19 must never become 342). */
export const MGDL_ALL_LOW_WHOLE_NUMBERS = [
  { type: 'sgv', sgv: 31, date: 1766487000000 },
  { type: 'sgv', sgv: 25, date: 1766486700000 },
  { type: 'sgv', sgv: 19, date: 1766486400000 },
]
