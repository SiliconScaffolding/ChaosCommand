/*
 * Golden tests for Known Genetic Variants (My Known Variants & Family Known Variants).
 * Run via: node scripts/run-goldens.mjs
 */

import {
  ZYGOSITY_OPTIONS,
  CLASSIFICATION_OPTIONS,
  VERIFICATION_OPTIONS,
  normalizeGeneSymbol,
  validateVariantDraft,
  isClassificationStale,
  formatVariantSummary,
  type GeneticVariantEntry,
} from '../genetics/variant-types'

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

console.log('\n[genetic-variants.golden.test.ts]')

// 1. Gene normalization
assert('normalizes lowercase and spaces in gene symbol', normalizeGeneSymbol(' cftr ') === 'CFTR')
assert('preserves hyphenated gene symbol', normalizeGeneSymbol('hla-b') === 'HLA-B')

// 2. Never uses "just a carrier" anywhere
const allLabels = [
  ...ZYGOSITY_OPTIONS.map(o => o.label),
  ...CLASSIFICATION_OPTIONS.map(o => o.label),
  ...VERIFICATION_OPTIONS.map(o => o.label),
].join(' ').toLowerCase()
assert('labels never say "just a carrier"', !allLabels.includes('just a carrier'))

// 3. Draft validation
assert('rejects missing gene and variantText', validateVariantDraft({ scope: 'self' }).length === 2)
assert('family scope requires relationship', validateVariantDraft({ scope: 'family', gene: 'CFTR', variantText: 'c.123G>A' }).some(e => e.includes('relationship')))
assert('rejects invalid classification date format', validateVariantDraft({ scope: 'self', gene: 'HBB', variantText: 'c.100A>T', classificationDate: '12/24/2026' }).length === 1)
assert('rejects VAF > 100', validateVariantDraft({ scope: 'self', gene: 'HBB', variantText: 'c.100A>T', vafOrHeteroplasmyPct: 120 }).length === 1)
assert('accepts valid self draft', validateVariantDraft({ scope: 'self', gene: 'HBB', variantText: 'c.100A>T', classificationDate: '2026-06-15', vafOrHeteroplasmyPct: 25 }).length === 0)
assert('accepts valid family draft', validateVariantDraft({ scope: 'family', gene: 'CFTR', variantText: 'c.200G>C', relationship: 'sibling' }).length === 0)

// 4. Stale VUS reclassification check
assert('VUS classified 3 years ago is flagged stale', isClassificationStale('vus', '2023-01-10', '2026-12-24') === true)
assert('VUS classified 6 months ago is not stale', isClassificationStale('vus', '2026-06-10', '2026-12-24') === false)
assert('Pathogenic classified 5 years ago is not flagged as stale VUS', isClassificationStale('pathogenic', '2021-01-10', '2026-12-24') === false)
assert('missing date is never flagged stale', isClassificationStale('vus', undefined, '2026-12-24') === false)

// 5. Clinical summary formatting
const sample: GeneticVariantEntry = {
  id: 'var-1',
  scope: 'self',
  gene: 'LDLR',
  variantText: 'c.1234G>A (p.Arg412Gln)',
  zygosity: 'heterozygous',
  classification: 'vus',
  classificationDate: '2024-03-01',
  verificationStatus: 'igv-confirmed',
  createdAt: '2026-12-24T12:00:00Z',
  updatedAt: '2026-12-24T12:00:00Z',
}
const summary = formatVariantSummary(sample)
assert('summary includes gene and verbatim variant', summary.includes('LDLR c.1234G>A (p.Arg412Gln)'))
assert('summary includes copies/zygosity', summary.includes('Heterozygous (1 copy)'))
assert('summary includes classification date', summary.includes('VUS (2024-03-01)'))
assert('summary includes verification status', summary.includes('IGV confirmed'))
assert('summary never says "just a carrier"', !summary.toLowerCase().includes('just a carrier'))

console.log(`\nResult: ${passed} passed, ${failed} failed\n`)
if (failed > 0) process.exit(1)
