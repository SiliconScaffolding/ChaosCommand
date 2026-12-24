/*
 * Golden regression guard: keep personal health details out of unencrypted
 * localStorage keys and console logs.
 * Run via: node scripts/run-goldens.mjs
 */

import * as fs from 'fs'
import * as path from 'path'

let passed = 0
let failed = 0

function assert(name: string, cond: boolean, detail?: string) {
  if (cond) {
    passed++
    console.log(`  PASS: ${name}`)
  } else {
    failed++
    console.error(`  FAIL: ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

function readRel(relPath: string): string {
  // Compiled golden runs from a temp dir, so resolve relative to repo root (cwd).
  return fs.readFileSync(path.join(process.cwd(), relPath), 'utf8')
}

console.log('\n[privacy-plaintext.golden.test.ts]')

const labParser = readRel('lib/services/lab-parser.ts')
assert('lab-parser never writes DIAG_KEY to localStorage', !/localStorage\.setItem\s*\(\s*DIAG_KEY/.test(labParser))
assert('lab-parser exports clearLastLabParserDiagnostics', labParser.includes('export function clearLastLabParserDiagnostics'))

const dexieDb = readRel('lib/database/dexie-db.ts')
assert('dexie-db never writes chaos-last-save-error to localStorage', !/localStorage\.setItem\s*\(\s*['"]chaos-last-save-error['"]/.test(dexieDb))

const gspotGen = readRel('lib/database/g-spot-2.0-advanced-bland-generator.ts')
assert('gspot generator never writes gspot2-debug to localStorage', !/localStorage\.setItem\s*\(\s*['"]gspot2-debug['"]/.test(gspotGen))

const userCtx = readRel('lib/contexts/user-context.tsx')
assert('user-context scrubs legacy plaintext keys on startup/logout', userCtx.includes('scrubLegacyPlaintextStorage') && userCtx.includes('clearLastLabParserDiagnostics'))

const movementHist = readRel('app/movement/movement-history.tsx')
assert('movement-history does not log raw entries or content', !movementHist.includes('Raw data.content') && !movementHist.includes('Entry in map function'))

const providersPage = readRel('app/providers/page.tsx')
assert('providers page does not log provider addresses', !providersPage.includes('Address data:') && !providersPage.includes('Final mappedData:'))
assert('providers calendar export filename omits providerName', !providersPage.includes('appointment.providerName') || !/filename=\{`appt-\$\{.*providerName/.test(providersPage))

const timelinePage = readRel('app/timeline/page.tsx')
assert('timeline page does not log ALL USER DATA or full saved event', !timelinePage.includes('ALL USER DATA:') && !timelinePage.includes('SAVING TO DATABASE:'))

const reproCard = readRel('app/reproductive-health/ovulation-prediction-card.tsx')
const reproPred = readRel('app/reproductive-health/ovulation-predictor.ts')
assert('reproductive health does not log entries to console', !reproCard.includes('Entries passed to prediction:') && !reproPred.includes('Sample entries:'))

const medHook = readRel('lib/hooks/use-medication-tracker.ts')
assert('medication hook does not log brandName or genericName', !/console\.log\(.*brandName/.test(medHook))

const docUploader = readRel('components/document-uploader.tsx')
assert('document-uploader does not log file.name or newProvider.name', !/console\.log\(.*file\.name/.test(docUploader) && !/console\.log\(.*newProvider\.name/.test(docUploader))

const notifService = readRel('lib/services/notification-service.ts')
assert('notification-service prunes old reminders and legacy named med subcategories', notifService.includes('pruneReminderRows') && notifService.includes('isLegacyNamedMedReminderSubcategory'))
assert('notification-service does not log record.id', !notifService.includes('Scheduled reminder ${record.id}'))

console.log(`\nResult: ${passed} passed, ${failed} failed\n`)
if (failed > 0) process.exit(1)
