/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 🧪 Golden suite for "Open to…" (lib/start-page.ts). Run: npm test
 */

import { readFileSync } from 'node:fs'
import { startPageOptions, resolveStartPage, NOT_A_START_PAGE } from '../start-page'

let pass = 0, fail = 0
function check(cond: boolean, label: string) {
  if (cond) { pass++; console.log(`  ✓ ${label}`) }
  else { fail++; console.log(`  ✗ FAIL: ${label}`) }
}

console.log('\n🏠 start page')
const opts = startPageOptions()
const paths = opts.map(o => o.path)
check(paths.includes('/routines'), 'Routines can be picked (Ren\'s example)')
for (const p of NOT_A_START_PAGE) check(!paths.includes(p), `${p} is not offered`)
check(opts.every((o, i) => i === 0 || opts[i - 1].name.localeCompare(o.name) <= 0), 'list is A to Z')
check(resolveStartPage('/routines') === '/routines', 'a saved real page is used')
check(resolveStartPage(null) === null, 'nothing saved = stay Home')
check(resolveStartPage('/gone-forever') === null, 'a removed page falls back to Home, not a 404')
check(resolveStartPage('/logout') === null, 'a page that is not allowed is ignored even if saved')

// The redirect itself lives in app-wrapper. Guard the parts that keep people safe.
const wrapper = readFileSync('components/app-wrapper.tsx', 'utf8')
check(/isDemoPin\(userPin\)/.test(wrapper), 'demo PIN never follows a start page')
check(/pathname !== '\/'/.test(wrapper), 'only redirects from exactly Home')
check(/startPageHandled\.current = true/.test(wrapper), 'once per sign-in, so the Home button still works')

console.log(`\n${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
