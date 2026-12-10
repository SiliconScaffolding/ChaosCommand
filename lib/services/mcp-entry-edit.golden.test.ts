/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * mcp-entry-edit.golden.test.ts: chaos_update_entry may change an entry's fields,
 * and nothing else. It can't move, delete, re-id or un-mark an entry, and every
 * change keeps the old value so the person can see what the AI did.
 *
 * 🔒 All entries here are made up.
 *
 * Run: npm test   (scripts/run-goldens.mjs compiles every *.golden.test.ts here)
 */

import { applyEntryEdit, checkEntryChanges, MAX_EDIT_HISTORY, PROTECTED_FIELDS, NOT_EDITABLE_SUBCATEGORIES } from './mcp-entry-edit'

let failed = 0
function check(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  (got ${JSON.stringify(got)}, want ${JSON.stringify(want)})`}`)
  if (!ok) failed++
}
function throws(name: string, fn: () => unknown, mustSay: string) {
  try {
    fn()
    console.log(`  FAIL  ${name}  (did not throw)`)
    failed++
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    const ok = msg.includes(mustSay)
    console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  (message: ${msg})`}`)
    if (!ok) failed++
  }
}

console.log('\nMCP entry edit goldens:')

const NOW = '2026-12-10T20:00:00.000Z'
// App-made entries teach the shape: painIntensity is always a number.
const appMade = [
  { id: 'a1', date: '2026-11-20', painIntensity: 4, notes: 'app' },
  { id: 'a2', date: '2026-11-21', painIntensity: 6, notes: 'app' },
]
const aiEntry = { id: 'hp-ai-1', date: '2026-11-20', painIntensity: null, notes: 'Woke up with a headache', source: 'ai-mcp', createdAt: '2026-11-27T17:45:19.236Z' }
const day = [appMade[0], aiEntry]
const shapeSource = [...appMade, aiEntry]

// ✅ The thing Ren asked for: fill in a blank later
{
  const r = applyEntryEdit(day, 'hp-ai-1', { painIntensity: 5 }, NOW, shapeSource)
  check('the blank level gets its number', r.entry.painIntensity, 5)
  check('list length never changes (no add, no delete)', r.entries.length, 2)
  check('the other entry is untouched (same object)', r.entries[0] === appMade[0], true)
  check('changedFields names the field', r.changedFields, ['painIntensity'])
  check('marked AI-edited', r.entry.aiEdited, true)
  check('edit time stamped', r.entry.aiEditedAt, NOW)
  check('updatedAt bumped', r.entry.updatedAt, NOW)
  check('old value kept so it can be put back', r.entry.aiEditHistory, [{ at: NOW, changed: { painIntensity: { from: null, to: 5 } } }])
  check('id kept', r.entry.id, 'hp-ai-1')
  check('day kept', r.entry.date, '2026-11-20')
  check('createdAt kept', r.entry.createdAt, '2026-11-27T17:45:19.236Z')
  check('source kept (still says ai-mcp)', r.entry.source, 'ai-mcp')
  check('the original list is not mutated', day[1].painIntensity, null)
}

// ✅ App-made entries can be edited too, and stay app-made (no source invented)
{
  const r = applyEntryEdit(day, 'a1', { notes: 'app, AI fixed a typo' }, NOW, shapeSource)
  check('app entry note changed', r.entry.notes, 'app, AI fixed a typo')
  check('app entry gets no invented source', 'source' in r.entry, false)
  check('app entry is marked AI-edited', r.entry.aiEdited, true)
}

// ✅ Setting a level back to null ("not recorded") is allowed
check('null is allowed for a number field', checkEntryChanges({ painIntensity: null }, shapeSource), [])

// ✅ History accumulates and is capped
{
  let list: any[] = day
  for (let i = 0; i < MAX_EDIT_HISTORY + 5; i++) {
    list = applyEntryEdit(list, 'hp-ai-1', { notes: `n${i}` }, `2026-12-10T20:${String(i).padStart(2, '0')}:00.000Z`, shapeSource).entries
  }
  const hist = list[1].aiEditHistory
  check('history is capped', hist.length, MAX_EDIT_HISTORY)
  check('newest edit is last', hist[hist.length - 1].changed.notes.to, `n${MAX_EDIT_HISTORY + 4}`)
}

// 🛑 Refusals (each must say why, so the AI can tell the person)
throws('no id → refused', () => applyEntryEdit(day, '', { notes: 'x' }, NOW, shapeSource), '"id" is required')
throws('unknown id → refused', () => applyEntryEdit(day, 'nope', { notes: 'x' }, NOW, shapeSource), 'No entry with id')
throws('a guessed number as text → refused', () => applyEntryEdit(day, 'hp-ai-1', { painIntensity: '7' }, NOW, shapeSource), 'must be a number')
throws('moving to another day → refused', () => applyEntryEdit(day, 'hp-ai-1', { date: '2026-11-21' }, NOW, shapeSource), "can't be changed")
throws('changing the id → refused', () => applyEntryEdit(day, 'hp-ai-1', { id: 'a1' }, NOW, shapeSource), "can't be changed")
throws('un-marking as AI → refused', () => applyEntryEdit(day, 'hp-ai-1', { source: 'user' }, NOW, shapeSource), "can't be changed")
throws('erasing the edit history → refused', () => applyEntryEdit(day, 'hp-ai-1', { aiEditHistory: [] }, NOW, shapeSource), "can't be changed")
throws('empty changes → refused', () => applyEntryEdit(day, 'hp-ai-1', {}, NOW, shapeSource), 'empty')
throws('changes not an object → refused', () => applyEntryEdit(day, 'hp-ai-1', ['x'] as any, NOW, shapeSource), 'must be an object')
throws('no actual change → refused', () => applyEntryEdit(day, 'hp-ai-1', { notes: 'Woke up with a headache' }, NOW, shapeSource), 'already what the entry says')
throws('duplicate ids → refused, not guessed', () => applyEntryEdit([aiEntry, { ...aiEntry }], 'hp-ai-1', { notes: 'x' }, NOW, shapeSource), 'share the id')

// 🧱 The fences exist
check('id is protected', (PROTECTED_FIELDS as readonly string[]).includes('id'), true)
check('safety plan is not editable by an AI', (NOT_EDITABLE_SUBCATEGORIES as readonly string[]).includes('safety-plan'), true)

if (failed) {
  console.error(`\n${failed} MCP entry edit golden(s) FAILED.`)
  process.exit(1)
}
console.log('\nAll MCP entry edit goldens passed.\n')
