/*
 * Copyright (c) 2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 */
/** page-broke.golden.test.ts: a dropped download reloads once, a real bug never does, and nothing loops. */
import { isMissingPiece, mayReload } from '../page-broke'

let failed = 0
const check = (name: string, ok: boolean) => { console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}`); if (!ok) failed++ }
const chunk = { name: 'ChunkLoadError', message: 'Loading chunk 4635 failed.' }
const now = 1_000_000_000

console.log('\n🩹 when a page breaks')
check('a chunk that did not load is a missing piece', isMissingPiece(chunk))
check('so is a stylesheet', isMissingPiece({ message: 'Loading CSS chunk 12 failed.' }))
check('so is Safari saying it its own way', isMissingPiece({ name: 'TypeError', message: 'Importing a module script failed.' }))
check('a real bug is not', !isMissingPiece({ name: 'TypeError', message: "Cannot read properties of undefined (reading 'map')" }))
check('nothing at all is not', !isMissingPiece(null))
check('first time: reload', mayReload(chunk, 0, now))
check('again ten seconds later: show the screen, do not loop', !mayReload(chunk, now - 10_000, now))
check('much later: reload is fine again', mayReload(chunk, now - 120_000, now))
check('a real bug never reloads by itself', !mayReload({ message: 'boom' }, 0, now))

if (failed) { console.log(`\n❌ ${failed} failed`); process.exit(1) }
console.log('\n✅ page-broke: all good')
