/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * ✏️ mcp-entry-edit.ts — the rules for chaos_update_entry, kept pure so they can be tested.
 *
 * 2026-12-10: Ren asked whether I'd "given myself edit". The MCP could only ADD, so a
 * back-filled entry with a blank level could never get its number later, and a typo in
 * a note was there for good. This is edit, with the same safety model as add:
 *   • only an entry that already exists, found by the id the APP gave it
 *   • only inside a tracker (category "tracker"), never settings, reminders, the safety plan
 *   • the fields that say what an entry IS (id, date, when it was made, who made it) can't
 *     be changed. Moving an entry to another day would need a delete, and there is NO delete.
 *   • a number field the app always fills in must be a number or null ("not recorded"),
 *     same rule as add (see mcp-entry-shape.ts). Never a guessed number, never "7" as text.
 *   • the entry is stamped as AI-edited, and the OLD value of every changed field is kept
 *     on the entry (aiEditHistory), so the person can see exactly what an AI changed and
 *     put it back by hand.
 *
 * Pure: no React, no "@/" imports (the golden suite runs this with node).
 */

import { expectedNumericFields } from './mcp-entry-shape'

/** Fields an AI edit may never change: they say what the entry IS, who made it, and what was edited. */
export const PROTECTED_FIELDS = [
  'id', 'date', 'createdAt', 'updatedAt', 'source',
  'aiEdited', 'aiEditedAt', 'aiEditHistory',
] as const

/** Trackers whose entries an AI may not edit even though they live under "tracker". Crisis material stays the person's own. */
export const NOT_EDITABLE_SUBCATEGORIES = ['safety-plan', 'hope-reminders'] as const

/** Keep this many edit records on one entry; older ones fall off the front. */
export const MAX_EDIT_HISTORY = 25

export interface AiEditRecord {
  at: string
  /** field → { from, to }. `from` is undefined when the field wasn't there before. */
  changed: Record<string, { from: unknown; to: unknown }>
}

export interface EditResult {
  /** The whole entries list for that day, with the one entry replaced. */
  entries: any[]
  /** The entry as it is now saved. */
  entry: Record<string, any>
  /** Which fields actually changed (a value set to what it already was isn't a change). */
  changedFields: string[]
}

const sameValue = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v)

/** Plain-English reasons this set of changes can't be saved. Empty means fine. */
export function checkEntryChanges(changes: unknown, existingEntries: any[]): string[] {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) {
    return ['"changes" must be an object of field: new value, e.g. { "painIntensity": 6 }.']
  }
  const keys = Object.keys(changes as object)
  if (keys.length === 0) return ['"changes" is empty, so there is nothing to edit.']
  const problems: string[] = []
  const locked = keys.filter(k => (PROTECTED_FIELDS as readonly string[]).includes(k))
  if (locked.length) {
    problems.push(
      `${locked.map(k => `"${k}"`).join(', ')} can't be changed: they say what the entry is and who made it. ` +
      `An entry can't be moved to another day (that would need a delete, and there is no delete).`,
    )
  }
  const numeric = expectedNumericFields(existingEntries)
  for (const k of keys) {
    const v = (changes as Record<string, unknown>)[k]
    if (numeric.includes(k) && v !== null && !isNum(v)) {
      problems.push(`"${k}" must be a number (like ${k}: 4) or null for "not recorded", not ${JSON.stringify(v)}. Never guess a number.`)
    }
    if (typeof v === 'function' || (typeof v === 'number' && !Number.isFinite(v))) {
      problems.push(`"${k}" isn't a value that can be saved.`)
    }
  }
  return problems
}

/**
 * Apply an AI's edit to one entry in a day's list. Throws a plain-English Error the AI
 * should relay. Never adds or removes an entry: the list comes back the same length.
 */
export function applyEntryEdit(
  list: any[],
  entryId: string,
  changes: Record<string, unknown>,
  now: string,
  existingEntries: any[] = list,
): EditResult {
  if (!entryId || typeof entryId !== 'string') {
    throw new Error('"id" is required: the id of the entry to edit, exactly as chaos_read_entries shows it.')
  }
  const problems = checkEntryChanges(changes, existingEntries)
  if (problems.length) throw new Error(`Nothing was changed. ${problems.join(' ')}`)

  const matches = list.filter(e => e && typeof e === 'object' && e.id === entryId)
  if (matches.length === 0) {
    throw new Error(`No entry with id "${entryId}" on that day, so nothing was changed. Read the day with chaos_read_entries and copy the id exactly.`)
  }
  if (matches.length > 1) {
    throw new Error(`Two entries on that day share the id "${entryId}", so editing one would be a guess. Nothing was changed; the user can fix it in the app.`)
  }

  const before = matches[0] as Record<string, any>
  const changed: AiEditRecord['changed'] = {}
  for (const [k, v] of Object.entries(changes)) {
    if (!sameValue(before[k], v)) changed[k] = { from: before[k], to: v }
  }
  const changedFields = Object.keys(changed)
  if (changedFields.length === 0) {
    throw new Error('Every value sent is already what the entry says, so nothing was changed.')
  }

  const history: AiEditRecord[] = Array.isArray(before.aiEditHistory) ? before.aiEditHistory : []
  const after: Record<string, any> = {
    ...before,
    ...changes,
    // 🔒 the identity of the entry, put back on top so nothing above can override it
    id: before.id,
    ...(before.date !== undefined ? { date: before.date } : {}),
    ...(before.createdAt !== undefined ? { createdAt: before.createdAt } : {}),
    ...(before.source !== undefined ? { source: before.source } : {}),
    updatedAt: now,
    aiEdited: true,
    aiEditedAt: now,
    aiEditHistory: [...history, { at: now, changed }].slice(-MAX_EDIT_HISTORY),
  }

  return {
    entries: list.map(e => (e === before ? after : e)),
    entry: after,
    changedFields,
  }
}
