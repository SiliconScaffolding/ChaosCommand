/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * still-windows.golden.test.ts: a pop-up window never moves.
 *
 * A hover effect meant for cards grabbed a whole window and threw it across the screen each time the
 * mouse crossed its edge. For somebody with a seizure condition that isn't a cosmetic bug. This checks
 * that the two protections are still in place: no transform-centring, and the rule that outranks themes.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

let failed = 0
const check = (name: string, ok: boolean, extra = '') => { console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${extra}`}`); if (!ok) failed++ }

console.log('\n🛑 a window never moves')
const code = readFileSync('components/ui/dialog.tsx', 'utf8').replace(/\/\/.*$/gm, '')
const content = code.slice(code.indexOf('const DialogContent'), code.indexOf('DialogContent.displayName'))
check('windows are centred by margins', /inset-0 m-auto/.test(content))
check('and not by a transform, a slide or a zoom', !/translate-[xy]-|slide-in|slide-out|zoom-in|zoom-out/.test(content))

const css = readFileSync('app/globals.css', 'utf8')
check('the rule that outranks every theme is there', /:not\(#x\):not\(#y\) :is\(\[role="dialog"\], \[role="alertdialog"\]\):hover \{\s*transform: none !important;/.test(css))
check('and covers what is inside a window', /\[role="alertdialog"\]\) :is\(\[class\*="card"\], button, a, input/.test(css))

check('cards hold still while a calendar or list is pinned to one', /:has\(\[data-radix-popper-content-wrapper\][^{]*\[class\*="card"\]:not\(\[data-radix-popper-content-wrapper\] \*\):hover \{\s*transform: none !important;\s*transition: none !important;/.test(css))
check('but the list itself is never paused, or it opens see-through', !/\[class\*="card"\] \{\s*animation-play-state: paused/.test(css) && /:not\(\[data-radix-popper-content-wrapper\] \*\) \{\s*animation-play-state: paused/.test(css))
check('lists and calendars fade in place', /\[data-radix-popper-content-wrapper\] > \* \{\s*--tw-enter-scale: 1 !important/.test(css))
check('letters are fetched before a window opens', /fetchLettersEarly\(\)/.test(readFileSync('components/theme-loader.tsx', 'utf8')))

const stronger: string[] = []
const walk = (d: string) => { for (const f of readdirSync(d, { withFileTypes: true })) { const p = join(d, f.name).replace(/\\/g, '/'); if (f.isDirectory()) walk(p); else if (p.endsWith('.css') && /#[a-z][\w-]*[^{};]*:hover[^{}]*\{[^}]*transform/i.test(readFileSync(p, 'utf8'))) stronger.push(p) } }
walk('styles')
check('no theme uses an #id hover hop, which could outrank it', stronger.length === 0, stronger.join(', '))

if (failed) { console.log(`\n❌ ${failed} failed`); process.exit(1) }
console.log('\n✅ still-windows: all good')
