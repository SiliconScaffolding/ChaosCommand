/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * encrypted-reads.golden.test.ts: read first, filter after.
 *
 * Entries are encrypted on the device, and the unlocking happens on ordinary reads. Three handy
 * database shortcuts skip it: filtering inside the query (.and / .filter), looping with .each, and
 * asking for a list backwards (.reverse). They hand back scrambled text, and the screen treats that
 * as data. That is how the Devices page showed "Custom Device, started Invalid Date" for months.
 *
 * So this reads the source and fails if anybody (me included) writes one of those again.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const files: string[] = []
const walk = (dir: string) => {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, f.name).replace(/\\/g, '/')
    if (f.isDirectory()) { if (f.name !== 'node_modules') walk(p) }
    else if (/\.tsx?$/.test(f.name) && !/golden|_test\.ts$/.test(f.name)) files.push(p)
  }
}
for (const d of ['app', 'components', 'lib', 'modules']) walk(d)

// Only these two rows' plain, never-encrypted labels are looked at, so a cursor is safe there.
const SAFE: string[] = ['app/timeline/page.tsx']

/** From the table name to the first call that ends the query, with nothing awaited in between. */
const SHORTCUT = /\b(daily_data|image_blobs|pattern_snapshots|user_tags)\b((?:\s*\.\s*(?:where|equals|between|anyOf|startsWith|orderBy|limit|offset|above|below|aboveOrEqual|belowOrEqual)\((?:[^()]|\([^()]*\))*\))*)\s*\.\s*(and|filter|each|reverse)\(/g

export const findShortcuts = (source: string): string[] =>
  [...source.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '').matchAll(SHORTCUT)].map(m => `.${m[3]}(`)

let failed = 0
const check = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  (got ${JSON.stringify(got)}, want ${JSON.stringify(want)})`}`)
  if (!ok) failed++
}

console.log('\n🔐 the test can tell the two apart')
check('catches the Devices one', findShortcuts("await db.daily_data\n  .where('category')\n  .equals(X.HEALTH)\n  .and((r: any) => r.a === B)\n  .toArray()"), ['.and('])
check('catches a backwards list', findShortcuts("db.pattern_snapshots.orderBy('run_at').reverse().first()"), ['.reverse('])
check('reading first is fine', findShortcuts("(await db.daily_data.where('category').equals(X).toArray()).filter(r => r.a)"), [])

console.log('\n🔐 every file in the app')
const bad = files.filter(f => !SAFE.includes(f)).map(f => ({ f, hits: findShortcuts(readFileSync(f, 'utf8')) })).filter(x => x.hits.length)
check(`none of ${files.length} files filter inside an encrypted query`, bad, [])

if (failed) { console.log(`\n❌ ${failed} failed`); process.exit(1) }
console.log('\n✅ encrypted-reads: all good')
