/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Fable 5.2)
 *
 * 🧪 Golden suite for the second pass on CHA-771 and CHA-772 (2026-12-10).
 *
 * The first pass (2026-10-30, shipped in 1.0.8) fixed the real bugs: the Safety Plan now
 * saves and proves it, and a missing level says "level not recorded". This suite covers
 * what that pass left:
 *   • CHA-771: the big crisis BUTTONS were buttons with a click handler, not real
 *     tel:/sms: links, and no crisis link had a spoken name for a screen reader.
 *   • CHA-772: a level that IS in a stored entry, as text or under another field name,
 *     was shown as "not recorded".
 *
 * ALL DATA HERE IS FAKE. Phone numbers are 555-01xx (reserved for fiction).
 * Run:  npm test
 */

import { readFileSync, readdirSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { join } from 'node:path'
import { telHref, smsHref, parseTextInstruction, callLabel, textLabel } from './crisis-contact'
import { createDefaultSafetyPlan, normalizeSafetyPlan } from './safety-plan'
import { readPainLevel, painLevelText } from './pain-level'
import { CRISIS_RESOURCES } from '../../app/crisis-support/crisis-constants'

let pass = 0, fail = 0
function check(cond: boolean, label: string) {
  if (cond) { pass++; console.log(`  ✓ ${label}`) }
  else { fail++; console.log(`  ✗ FAIL: ${label}`) }
}

console.log('\n📞 crisis links + 🌈 pain level golden suite (CHA-771, CHA-772)\n')

// ── CHA-771: the crisis lines are there when the person has saved NOTHING ──────────
{
  const T0 = '2026-12-10T12:00:00.000Z'
  for (const [what, plan] of [
    ['a brand-new plan', createDefaultSafetyPlan(T0)],
    ['no stored row (null)', normalizeSafetyPlan(null, T0)],
    ['an unreadable stored row', normalizeSafetyPlan('not json', T0)],
    ['a stored row with no hotline list', normalizeSafetyPlan({ reasonsToLive: [] }, T0)],
  ] as const) {
    const first = plan.crisisHotlines[0]
    check(!!first && telHref(first.phone) === 'tel:988', `${what}: 988 is listed and is a tel: link`)
  }
}

// ── The 988 button can always be READ: its ink outranks every theme's link color (12/24, 1.15:1 in one theme) ──
{
  const css = readFileSync('styles/chaos-themes.css', 'utf8')
  check(/:not\(#x\) a\.bg-destructive \{ color: hsl\(var\(--destructive-foreground\)\) !important; \}/.test(css), 'the red crisis button keeps its own ink in every theme')
  check(/:not\(#x\)[^\n]*a\.crisis-emergency-btn[^\n]*color: hsl\(var\(--foreground\)\) !important/.test(css), 'so do the other crisis buttons')
}

// ── CHA-771: every built-in resource number is tappable, and says who it calls ─────
{
  const withPhone = CRISIS_RESOURCES.filter(r => r.phone)
  const withText = CRISIS_RESOURCES.filter(r => r.text)
  check(withPhone.length > 0 && withText.length > 0, `the built-in list has phone lines (${withPhone.length}) and text lines (${withText.length})`)
  check(withPhone.every(r => /^tel:\+?\d+$/.test(telHref(r.phone))), 'every built-in phone number becomes a tel: link')
  check(withPhone.every(r => callLabel(r.phone, r.name).startsWith('Call ') && callLabel(r.phone, r.name).includes(r.name)),
    'every built-in phone link has a spoken name that says who it calls')
  const parsed = withText.map(r => ({ r, t: parseTextInstruction(r.text) }))
  check(parsed.every(({ t }) => !!t && /^sms:\+?\d+/.test(smsHref(t.number, t.keyword || undefined))), 'every built-in text line becomes an sms: link')
  check(parsed.every(({ r, t }) => !!t && textLabel(t.number, t.keyword, r.name).startsWith('Text ')), 'every built-in text link has a spoken name')
}

// ── CHA-771: the spoken names themselves ─────────────────────────────────────────
check(callLabel('988', '988 Suicide & Crisis Lifeline') === 'Call 988 Suicide & Crisis Lifeline, 988', 'call label: who, then the number')
check(callLabel('(555) 010-0199', 'Test Friend') === 'Call Test Friend, (555) 010-0199', 'call label for a personal contact')
check(callLabel('911') === 'Call 911', 'call label with no name is still a sentence')
check(callLabel('988', '988') === 'Call 988', 'a name that is just the number is not said twice')
check(callLabel('', 'Test Friend') === 'Test Friend', 'no number → no "Call" (nothing to dial)')
check(textLabel('741741', 'HOME', 'Crisis Text Line') === 'Text HOME to 741741, Crisis Text Line', 'text label with a keyword')
check(textLabel('838255', '', 'Veterans Crisis Line') === 'Text 838255, Veterans Crisis Line', 'text label with no keyword')

// ── CHA-771: in the SOURCE, crisis numbers go through the real-link components ──────
// (A check on the files, not on a rendered screen: it catches someone wiring a crisis
//  number to a plain button again. It can't prove the link works on a phone.)
{
  const dir = join(process.cwd(), 'app', 'crisis-support')
  const files = readdirSync(dir).filter(f => f.endsWith('.tsx'))
  const src = Object.fromEntries(files.map(f => [f, readFileSync(join(dir, f), 'utf8')]))
  check(files.length >= 5, `read the crisis screens (${files.length} files)`)
  const handDialled = files.filter(f => /openExternal\(\s*[`'"](tel|sms):/.test(src[f]) || /onClick=\{[^}]*(handleEmergencyCall|handleCrisisText|openPhone|openText)/.test(src[f]))
  check(handDialled.length === 0, `no crisis screen dials from a plain button's click handler → ${JSON.stringify(handDialled)}`)
  const page = src['page.tsx'] || ''
  // 🔀 2026-12-13 (BAce, store integrate): free-forever-yank-paywall made every number the
  // person's OWN (location preset + their edits), so the screens no longer contain "988" /
  // "741741" literally. These checks now hold BOTH rules at once: still real link components
  // (CHA-771), and never a hard-coded US number (free-forever, Ren 2026-12-08).
  check((page.match(/<TapToCall\b/g) || []).length >= 6 && /<TapToText\b[^>]*number=\{line\.text\}[^>]*keyword=\{line\.textKeyword\}/.test(page),
    'the Immediate Help buttons (each crisis line, the emergency number, Poison Help, text lines) are link components')
  check(/<TapToCall\b[^>]*phone=\{crisisNumber\}/.test(src['coping-toolkit.tsx'] || ''), 'the coping toolkit "Call <your crisis line>" is a link component')
  const hardCoded = files.filter(f => /<TapTo(Call|Text)\b[^>]*(phone|number)="(911|988|741741)"/.test(src[f]))
  check(hardCoded.length === 0, `no crisis link hard-codes 911 / 988 / 741741 → ${JSON.stringify(hardCoded)}`)
  const tap = readFileSync(join(process.cwd(), 'components', 'tap-to-reach.tsx'), 'utf8')
  check((tap.match(/aria-label=\{label\}/g) || []).length === 2 && (tap.match(/href=\{href\}/g) || []).length === 2,
    'both link components render a real href and an aria-label')
}

// ── CHA-771: RENDER the real components and look at the tags that come out ─────────
// The app's own <Button> and <TapToCall>/<TapToText> are compiled and rendered to HTML
// here (no window opens, no app starts). This is the check that the big red buttons are
// honest-to-goodness <a href="tel:…"> links with a spoken name, not a look-alike.
{
  const root = process.cwd()
  const out = join(root, '.tmp-render-golden')
  let html: string[] = []
  let renderError = ''
  try {
    rmSync(out, { recursive: true, force: true })
    mkdirSync(out, { recursive: true })
    writeFileSync(join(out, 'tsconfig.json'), JSON.stringify({
      extends: '../tsconfig.json',
      compilerOptions: {
        module: 'commonjs', moduleResolution: 'node', target: 'es2020', jsx: 'react', noEmit: false,
        incremental: false, isolatedModules: false, skipLibCheck: true, esModuleInterop: true,
        rootDir: '..', outDir: './js', plugins: [],
      },
      include: [], files: ['../components/tap-to-reach.tsx', '../components/ui/button.tsx'],
    }))
    // tsc may grumble about things outside these files; what matters is that it emitted.
    try { execSync(`npx tsc -p "${join(out, 'tsconfig.json')}"`, { stdio: 'pipe' }) } catch { /* checked below */ }
    writeFileSync(join(out, 'stub-opener.js'), 'exports.openUrl = async () => {}\n')
    writeFileSync(join(out, 'render.js'), `
      const Module = require('module'), path = require('path')
      const js = path.join(__dirname, 'js'), orig = Module._resolveFilename
      Module._resolveFilename = function (req, ...rest) {
        if (req === '@tauri-apps/plugin-opener') return path.join(__dirname, 'stub-opener.js') // never opens anything
        if (req.startsWith('@/')) req = path.join(js, req.slice(2))
        return orig.call(this, req, ...rest)
      }
      const React = require('react'), { renderToStaticMarkup } = require('react-dom/server')
      const { TapToCall, TapToText } = require(path.join(js, 'components/tap-to-reach.js'))
      const { Button } = require(path.join(js, 'components/ui/button.js'))
      const h = React.createElement
      console.log(JSON.stringify([
        h(Button, { asChild: true, variant: 'destructive' }, h(TapToCall, { phone: '988', who: '988 Suicide & Crisis Lifeline' }, 'Call 988 Now')),
        h(Button, { asChild: true, variant: 'outline' }, h(TapToText, { number: '741741', keyword: 'HOME', who: 'Crisis Text Line' }, 'Text HOME to 741741')),
        h(TapToCall, { phone: '(555) 010-0199', who: 'Test Friend' }, '(555) 010-0199'),
        h(TapToText, { number: '838255', who: 'Veterans Crisis Line' }),
        h(TapToCall, { phone: '', who: 'Nobody' }, 'no number saved'),
      ].map(e => renderToStaticMarkup(e))))
    `)
    html = JSON.parse(execSync(`node "${join(out, 'render.js')}"`, { stdio: ['ignore', 'pipe', 'pipe'] }).toString())
  } catch (e: any) {
    renderError = String(e?.stderr || e?.message || e).slice(0, 400)
  } finally {
    try { rmSync(out, { recursive: true, force: true }) } catch { /* best-effort cleanup */ }
  }
  check(html.length === 5, `the real components rendered${renderError ? ` → ${renderError}` : ''}`)
  const [call988, text741, personal, bareText, noNumber] = html.length === 5 ? html : ['', '', '', '', '']
  check(/^<a [^>]*href="tel:988"/.test(call988) && />Call 988 Now<\/a>$/.test(call988), 'a crisis BUTTON for 988 renders as <a href="tel:988">')
  check(call988.includes('aria-label="Call 988 Suicide &amp; Crisis Lifeline, 988"'), '…with its spoken name')
  check(/class="[^"]*bg-destructive/.test(call988), '…and still looks like the red button')
  check(/^<a [^>]*href="sms:741741\?body=HOME"/.test(text741) && text741.includes('aria-label="Text HOME to 741741, Crisis Text Line"'),
    'the Text HOME to 741741 button renders as <a href="sms:741741?body=HOME"> with a spoken name')
  check(/^<a [^>]*href="tel:5550100199"/.test(personal) && personal.includes('aria-label="Call Test Friend, (555) 010-0199"'),
    "a saved personal contact renders as a tel: link that says the contact's name")
  check(/^<a [^>]*href="sms:838255"/.test(bareText), 'a text line with no keyword renders as a plain sms: link')
  check(noNumber === '<span>no number saved</span>', 'a contact with no number is plain text, not a dead link')
}

// ── CHA-772: the level is read wherever the entry keeps it; nothing is invented ────
check(readPainLevel({ painIntensity: 7 }) === 7, "the app's own shape: a number")
check(readPainLevel({ painIntensity: 0 }) === 0, 'a level of 0 is a level, not "missing"')
check(readPainLevel({ painIntensity: '7' }) === 7, 'a number saved as text ("7") is shown, not hidden')
check(readPainLevel({ painIntensity: ' 6.5 ' }) === 6.5, 'text with spaces / a decimal')
check(readPainLevel({ severity: 6, source: 'ai-mcp' }) === 6, 'a level saved as "severity" is shown')
check(readPainLevel({ intensity: 4 }) === 4 && readPainLevel({ painLevel: 3 }) === 3 && readPainLevel({ level: '2' }) === 2, 'intensity / painLevel / level are read too')
check(readPainLevel({ painIntensity: 8, severity: 2 }) === 8, "the app's own field wins when both exist")
check(readPainLevel({ painIntensity: null, severity: 5 }) === 5, 'an explicit null in one field does not hide a number in another')
check(readPainLevel({ notes: 'migraine, sumatriptan', source: 'ai-mcp' }) === null, 'no level anywhere → null (the 2026-10 MCP entries)')
check(readPainLevel({ painIntensity: null }) === null, 'explicit null = not recorded')
check(readPainLevel({ severity: 'moderate' }) === null, 'a word is never turned into a number')
check(readPainLevel({ painIntensity: '' }) === null && readPainLevel({ painIntensity: '7ish' }) === null, 'empty or fuzzy text is not a number')
check(readPainLevel({ severity: 42 }) === null && readPainLevel({ painIntensity: -1 }) === null, 'a number off the 0-10 scale is not a level')
check(readPainLevel(null) === null && readPainLevel('7') === null && readPainLevel(undefined) === null, 'not-an-entry → null, no crash')
check(painLevelText({ severity: 6 }) === '6/10', 'chip text with a level')
check(painLevelText({ notes: 'x' }) === 'level not recorded', 'chip text without one')
{
  const stored = { id: 'fake-1', episodeType: 'migraine', painIntensity: '7', severity: 7, source: 'ai-mcp' }
  const before = JSON.stringify(stored)
  readPainLevel(stored); painLevelText(stored)
  check(JSON.stringify(stored) === before, 'reading a level never changes the stored entry')
  const shapes: unknown[] = [{}, { painIntensity: undefined }, { painIntensity: NaN }, { severity: '' }, { level: [] }, stored]
  check(shapes.every(e => !/^\s*\/10|undefined|NaN|null/.test(painLevelText(e))), 'no shape ever renders a bare "/10"')
}
// the screens actually use it
{
  const dir = join(process.cwd(), 'app', 'head-pain')
  for (const f of ['head-pain-history.tsx', 'head-pain-tracker.tsx', 'head-pain-analytics.tsx']) {
    const s = readFileSync(join(dir, f), 'utf8')
    check(/readPainLevel\(/.test(s) && !/typeof e(ntry)?\.painIntensity === 'number'/.test(s), `${f} reads the level through readPainLevel`)
  }
}

console.log(`\n${fail === 0 ? '✅' : '❌'} crisis links + pain level suite: ${pass} passed, ${fail} failed\n`)
if (fail > 0) process.exit(1)
