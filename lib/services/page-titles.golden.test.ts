/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * 🧪 Golden suite for "can you tell where you are without looking?" and a few things
 * that are easy to undo by accident. Run: npm test
 */

import { readdirSync, readFileSync } from 'node:fs'
import { PAGE_TITLES, pageTitle } from '../page-titles'

let pass = 0, fail = 0
function check(cond: boolean, label: string) {
  if (cond) { pass++; console.log(`  ✓ ${label}`) }
  else { fail++; console.log(`  ✗ FAIL: ${label}`) }
}

console.log('\n📣 page titles')
const routes: string[] = []
const walk = (dir: string, route: string) => {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    if (f.isDirectory()) walk(`${dir}/${f.name}`, `${route}/${f.name}`)
    else if (f.name === 'page.tsx') routes.push(route || '/')
  }
}
walk('app', '')
const untitled = routes.filter(r => !PAGE_TITLES[r])
check(untitled.length === 0, `all ${routes.length} pages have a name${untitled.length ? ', except ' + untitled.join(', ') : ''}`)
const names = Object.values(PAGE_TITLES)
check(new Set(names).size === names.length, 'no two pages share a name')
check(pageTitle('/crisis-support/') === 'Crisis Support - Chaos Command', 'a slash on the end is fine')
check(pageTitle('/nowhere') === 'Chaos Command', 'an unknown page still gets a title')

console.log('\n🧱 easy to undo by accident')
const src = (p: string) => readFileSync(p, 'utf8')
const toasters = ['app/layout.tsx', 'components/app-wrapper.tsx'].map(p => (src(p).match(/^\s*<Toaster \/>/gm) || []).length)
check(toasters[0] + toasters[1] === 1, 'exactly one <Toaster />, so messages are spoken once')
check(/<main id="main-content">/.test(src('app/layout.tsx')), 'the page content is a <main>')
check(/<SliderPrimitive\.Thumb\s+aria-label=\{ariaLabel\}/.test(src('components/ui/slider.tsx')), "a slider's name reaches the part that gets focus")
check(!/['"`\s]card-/.test(src('components/ui/pressable.tsx')), 'no "card" class on card titles (themes would grab it and shrink the click area)')
check(/role="alert" id="pin-error"/.test(src('components/pin-login.tsx')), 'PIN errors are spoken')

console.log(`\n${pass} passed, ${fail} failed`)
if (fail > 0) process.exit(1)
