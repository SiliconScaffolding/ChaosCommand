/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 📄 A small, careful CSV reader for CGM exports.
 *
 * Handles: quoted fields (with commas and "" inside), \r\n or \n line ends, a
 * byte-order mark at the start, and comma / semicolon / tab separators (European
 * Clarity exports and xDrip use semicolons). No library: nothing to update, nothing
 * that phones home.
 */

export type Delimiter = ',' | ';' | '\t'

/** Strip a leading byte-order mark. */
export function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
}

/** Split into physical lines (a quoted field spanning lines is rare in CGM files; we keep it simple). */
export function splitLines(text: string): string[] {
  return stripBom(text).split(/\r\n|\n|\r/)
}

/** Which separator does this (header) line use? The one that appears most outside quotes. */
export function detectDelimiter(line: string): Delimiter {
  const counts: Record<Delimiter, number> = { ',': 0, ';': 0, '\t': 0 }
  let inQ = false
  for (const ch of line) {
    if (ch === '"') inQ = !inQ
    else if (!inQ && (ch === ',' || ch === ';' || ch === '\t')) counts[ch as Delimiter]++
  }
  return (Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]) as Delimiter
}

/** Split one line into fields, honoring quotes. Fields are trimmed. */
export function splitRow(line: string, delim: Delimiter): string[] {
  const out: string[] = []
  let cur = ''
  let inQ = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQ) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++ } else inQ = false
      } else cur += ch
    } else if (ch === '"') inQ = true
    else if (ch === delim) { out.push(cur.trim()); cur = '' }
    else cur += ch
  }
  out.push(cur.trim())
  return out
}

/**
 * Read a number the way the file wrote it. With a semicolon or tab separator, a
 * comma can be the decimal point ("5,4" mmol/L in a German export).
 * Returns null for anything that isn't plainly a number (including "Low"/"High",
 * which the parsers handle themselves).
 */
export function readNumber(raw: string, delim: Delimiter): number | null {
  let s = String(raw ?? '').trim()
  if (!s) return null
  if (delim !== ',' && /^-?\d+,\d+$/.test(s)) s = s.replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/** Find the index of the first header whose text matches. -1 if none. */
export function findColumn(headers: string[], re: RegExp): number {
  return headers.findIndex(h => re.test(h))
}
