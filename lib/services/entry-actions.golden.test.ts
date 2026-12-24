/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * 🧪 Golden suite for "can somebody who isn't looking tell these buttons apart?"
 * Checks the spoken names, then reads the source and fails if a tracker history
 * goes back to a nameless pencil or a delete that doesn't ask first.
 * ALL DATA HERE IS FAKE. Run: npm test
 */

import { readdirSync, readFileSync } from 'node:fs'
import { entryName, entryWhen } from '../utils/entry-label'

let pass = 0, fail = 0
function check(cond: boolean, label: string) {
  if (cond) { pass++; console.log(`  ✓ ${label}`) }
  else { fail++; console.log(`  ✗ FAIL: ${label}`) }
}

console.log('\n🏷️ entry names')
const now = new Date(2026, 11, 23, 21, 0)
check(entryName('pain entry', { date: '2026-12-23' }, now) === 'pain entry, Dec 23', 'day only')
check(entryName('pain entry', { date: '2026-12-23', time: '14:15' }, now) === 'pain entry, Dec 23, 2:15 PM', 'day and time')
check(entryName('sleep entry', { date: '2025-01-02' }, now) === 'sleep entry, Jan 2, 2025', 'another year says the year')
check(entryName('glucose entry', { entry_date: '2026-12-23', entry_time: '08:05' }, now) === 'glucose entry, Dec 23, 8:05 AM', 'glucose field names')
check(entryName('pain entry', { date: '2026-12-23', timestamp: new Date(2026, 11, 23, 9, 30).toISOString() }, now) === 'pain entry, Dec 23, 9:30 AM', 'time from a timestamp')
check(entryName('job at Fake Co') === 'job at Fake Co', 'no date is fine')
check(entryWhen({ date: 'garbled' }, now) === '', 'a garbled date is left out, not read as "Invalid Date"')

console.log('\n🔎 no nameless edit or delete buttons')
const ICONS = 'Edit|Edit2|Edit3|Pencil|Trash2'
const bare = new RegExp(`<(Button|button)\\b((?:(?!<\\/?(?:Button|button)\\b)[\\s\\S])*?)>\\s*<(?:${ICONS})\\b[^>]*\\/>\\s*<\\/\\1>`, 'g')
const nameless: string[] = [], instant: string[] = []
const walk = (dir: string) => {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    const p = `${dir}/${f.name}`
    if (f.isDirectory()) { walk(p); continue }
    if (!p.endsWith('.tsx')) continue
    const src = readFileSync(p, 'utf8')
    for (const m of src.matchAll(bare)) if (!m[2].includes('aria-label')) nameless.push(p)
    // A history list hands its delete to the shared button, which asks first.
    if (/history\.tsx$/.test(p) && /<Trash2/.test(src) && !/DeleteEntryButton/.test(src)) instant.push(p)
  }
}
for (const d of ['app', 'components', 'modules']) walk(d)
check(nameless.length === 0, `every edit and delete button has a name${nameless.length ? ': ' + [...new Set(nameless)].join(', ') : ''}`)
check(instant.length === 0, `every history asks before deleting${instant.length ? ': ' + instant.join(', ') : ''}`)

console.log(`\n${pass} passed, ${fail} failed`)
if (fail > 0) process.exit(1)
