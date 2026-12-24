/*
 * Golden tests for Known Genetic Variants (My Known Variants & Family Known Variants).
 * Run via: node scripts/run-goldens.mjs
 */

import {
  ZYGOSITY_OPTIONS,
  CLASSIFICATION_OPTIONS,
  CLASSIFIED_BY_OPTIONS,
  EVIDENCE_OPTIONS,
  normalizeGeneSymbol,
  validateVariantDraft,
  formatEvidenceSummary,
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

// 2. Never uses "just a carrier" or "unverified" anywhere
const allLabels = [
  ...ZYGOSITY_OPTIONS.map(o => o.label),
  ...CLASSIFICATION_OPTIONS.map(o => o.label),
  ...CLASSIFIED_BY_OPTIONS.map(o => o.label),
  ...EVIDENCE_OPTIONS.map(o => o.label),
].join(' ').toLowerCase()
assert('labels never say "just a carrier"', !allLabels.includes('just a carrier'))
assert('labels never stamp "unverified"', !allLabels.includes('unverified'))
assert('classifiedBy includes self-review as equal citizen', CLASSIFIED_BY_OPTIONS.some(o => o.value === 'self-review'))

// 3. Draft validation (only gene is required for self; relationship also required for family)
assert('rejects missing gene', validateVariantDraft({ scope: 'self' }).length === 1)
assert('gene alone is valid for self variant', validateVariantDraft({ scope: 'self', gene: 'CFTR' }).length === 0)
assert('family scope requires relationship', validateVariantDraft({ scope: 'family', gene: 'CFTR' }).some(e => e.includes('relationship')))
assert('rejects invalid classification date format', validateVariantDraft({ scope: 'self', gene: 'HBB', classificationDate: '12/24/2026' }).length === 1)
assert('rejects VAF > 100', validateVariantDraft({ scope: 'self', gene: 'HBB', vafOrHeteroplasmyPct: 120 }).length === 1)
assert('rejects non-integer WGS runs', validateVariantDraft({ scope: 'self', gene: 'HBB', wgsRuns: 2.5 }).length === 1)
assert('accepts valid self draft with WGS runs and VAF', validateVariantDraft({ scope: 'self', gene: 'HBB', classificationDate: '2026-06-15', vafOrHeteroplasmyPct: 25, wgsRuns: 5 }).length === 0)
assert('accepts valid family draft', validateVariantDraft({ scope: 'family', gene: 'CFTR', relationship: 'sibling' }).length === 0)

// 4. Plain-English evidence summary
const wgsEv = formatEvidenceSummary({
  evidenceTypes: ['wgs', 'igv-reads', 'family-segregation'],
  wgsRuns: 5,
  wgsDepth: '30x',
})
assert('formats 5 whole genomes at 30x + IGV + family segregation', wgsEv === '5 whole genomes at 30x, looked at reads in IGV, passed down in the family')
const chipEv = formatEvidenceSummary({ evidenceTypes: ['snp-chip'] })
assert('SNP chip notes chips are often wrong about rare variants without "unverified"', chipEv.includes('chips are often wrong about rare variants') && !chipEv.toLowerCase().includes('unverified'))
assert('empty evidence returns empty string', formatEvidenceSummary({ evidenceTypes: [] }) === '')

// 5. Stale VUS reclassification check
assert('VUS classified 3 years ago is flagged stale', isClassificationStale('vus', '2023-01-10', '2026-12-24') === true)
assert('VUS classified 6 months ago is not stale', isClassificationStale('vus', '2026-06-10', '2026-12-24') === false)
assert('Pathogenic classified 5 years ago is not flagged as stale VUS', isClassificationStale('pathogenic', '2021-01-10', '2026-12-24') === false)
assert('missing date is never flagged stale', isClassificationStale('vus', undefined, '2026-12-24') === false)

// 6. Clinical summary formatting
const sample: GeneticVariantEntry = {
  id: 'var-1',
  scope: 'self',
  gene: 'LDLR',
  variantText: 'c.1234G>A (p.Arg412Gln)',
  zygosity: 'heterozygous',
  classification: 'likely-pathogenic',
  classifiedBy: 'self-review',
  classificationDate: '2026-03-01',
  evidenceTypes: ['wgs', 'family-segregation'],
  wgsRuns: 5,
  wgsDepth: '30x',
  createdAt: '2026-12-24T12:00:00Z',
  updatedAt: '2026-12-24T12:00:00Z',
}
const summary = formatVariantSummary(sample)
assert('summary includes gene and verbatim variant', summary.includes('LDLR c.1234G>A (p.Arg412Gln)'))
assert('summary includes copies/zygosity', summary.includes('Heterozygous (1 copy)'))
assert('summary includes classifiedBy and date', summary.includes('Likely Pathogenic (my own reading, 2026-03-01)'))
assert('summary includes plain-English evidence', summary.includes('5 whole genomes at 30x, passed down in the family'))
assert('summary never says "just a carrier" or "unverified"', !summary.toLowerCase().includes('just a carrier') && !summary.toLowerCase().includes('unverified'))

console.log(`\nResult: ${passed} passed, ${failed} failed\n`)
if (failed > 0) process.exit(1)
