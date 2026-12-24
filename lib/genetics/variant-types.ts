/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Lumen (Gemini)
 *
 * 🧬 variant-types.ts — Known Genetic Variants ("My Known Variants" & "Family Known Variants").
 *
 * Pure TypeScript (zero "@/" imports) so the golden suite runs it directly.
 * Design rules:
 *   • Two completely separate drawers: `genetic-variants` (self) vs `family-genetic-variants` (family).
 *   • Family entries record a relationship (never requiring a real name).
 *   • Copies/zygosity + parent of origin matter as much as the gene name; NEVER uses "just a carrier".
 *   • Stores verbatim lab notation, classification + classification date (for reclassification tracking),
 *     inheritance mode, and verification/confidence status (germline, IGV, possibly mosaic, artifact).
 *   • Strictly on-device; OFF printouts by default (GINA does not cover US life/disability/LTC insurance).
 */

export const MY_VARIANTS_SUBCATEGORY = 'genetic-variants'
export const FAMILY_VARIANTS_SUBCATEGORY = 'family-genetic-variants'

export type VariantScope = 'self' | 'family'

export type VariantZygosity =
  | 'heterozygous'
  | 'homozygous'
  | 'hemizygous'
  | 'compound-heterozygous'
  | 'mitochondrial'
  | 'unknown'

export type ParentOfOrigin =
  | 'maternal'
  | 'paternal'
  | 'both'
  | 'de-novo'
  | 'unknown'

export type VariantClassification =
  | 'pathogenic'
  | 'likely-pathogenic'
  | 'vus'
  | 'likely-benign'
  | 'benign'
  | 'risk-factor'
  | 'unclassified'

export type VerificationStatus =
  | 'germline-confirmed'
  | 'igv-confirmed'
  | 'possibly-mosaic'
  | 'possible-artifact'
  | 'unverified-array'
  | 'unknown'

export type InheritanceMode =
  | 'autosomal-dominant'
  | 'autosomal-recessive'
  | 'x-linked'
  | 'mitochondrial'
  | 'multifactorial'
  | 'unknown'

export type FamilyRelationship =
  | 'mother'
  | 'father'
  | 'sibling'
  | 'child'
  | 'maternal-grandparent'
  | 'paternal-grandparent'
  | 'maternal-aunt-uncle'
  | 'paternal-aunt-uncle'
  | 'cousin'
  | 'other-relative'

export type FamilyTestingStatus = 'tested' | 'inferred' | 'unknown'

export interface GeneticVariantEntry {
  id: string
  scope: VariantScope
  gene: string
  /** Exact change as written on the lab report (c., p., rsID, or genomic coordinate). */
  variantText: string
  zygosity: VariantZygosity
  /** Optional heteroplasmy or VAF percentage (0–100), useful for mitochondrial or mosaic findings. */
  vafOrHeteroplasmyPct?: number
  parentOfOrigin?: ParentOfOrigin
  classification: VariantClassification
  /** YYYY-MM-DD date when the lab assigned this classification (classifications change over time). */
  classificationDate?: string
  labOrTest?: string
  verificationStatus: VerificationStatus
  verificationNotes?: string
  inheritanceMode?: InheritanceMode
  pathways?: string[]
  associatedSymptoms?: string[]
  // Family-drawer fields (relationship only — no real names required)
  relationship?: FamilyRelationship
  relationshipNote?: string
  familyTested?: FamilyTestingStatus
  familySharesSymptoms?: boolean
  notes?: string
  tags?: string[]
  createdAt: string
  updatedAt: string
}

export const ZYGOSITY_OPTIONS: readonly { value: VariantZygosity; label: string }[] = [
  { value: 'heterozygous', label: 'Heterozygous (1 copy)' },
  { value: 'homozygous', label: 'Homozygous (2 copies)' },
  { value: 'hemizygous', label: 'Hemizygous (1 copy, X/Y)' },
  { value: 'compound-heterozygous', label: 'Compound heterozygous (2 different copies)' },
  { value: 'mitochondrial', label: 'Mitochondrial / heteroplasmic' },
  { value: 'unknown', label: 'Unknown' },
]

export const PARENT_ORIGIN_OPTIONS: readonly { value: ParentOfOrigin; label: string }[] = [
  { value: 'unknown', label: 'Unknown / not tested' },
  { value: 'maternal', label: 'Maternal (from mother)' },
  { value: 'paternal', label: 'Paternal (from father)' },
  { value: 'both', label: 'Both parents' },
  { value: 'de-novo', label: 'De novo (neither parent)' },
]

export const CLASSIFICATION_OPTIONS: readonly { value: VariantClassification; label: string; short: string }[] = [
  { value: 'pathogenic', label: 'Pathogenic (P)', short: 'Pathogenic' },
  { value: 'likely-pathogenic', label: 'Likely Pathogenic (LP)', short: 'Likely Pathogenic' },
  { value: 'vus', label: 'Variant of Uncertain Significance (VUS)', short: 'VUS' },
  { value: 'risk-factor', label: 'Risk Factor / Modifier', short: 'Risk Factor' },
  { value: 'likely-benign', label: 'Likely Benign (LB)', short: 'Likely Benign' },
  { value: 'benign', label: 'Benign (B)', short: 'Benign' },
  { value: 'unclassified', label: 'Unclassified / Not listed', short: 'Unclassified' },
]

export const VERIFICATION_OPTIONS: readonly { value: VerificationStatus; label: string; short: string }[] = [
  { value: 'germline-confirmed', label: 'Germline confirmed (clinical lab / repeated runs)', short: 'Germline confirmed' },
  { value: 'igv-confirmed', label: 'Confirmed on read review (IGV / orthogonal check)', short: 'IGV confirmed' },
  { value: 'possibly-mosaic', label: 'Possibly mosaic (check VAF / tissue differences)', short: 'Possibly mosaic' },
  { value: 'possible-artifact', label: 'Possible annotation or alignment artifact', short: 'Possible artifact' },
  { value: 'unverified-array', label: 'Unverified / consumer array (needs clinical confirmation)', short: 'Unverified array' },
  { value: 'unknown', label: 'Unknown / not checked', short: 'Unknown' },
]

export const INHERITANCE_OPTIONS: readonly { value: InheritanceMode; label: string; short: string }[] = [
  { value: 'unknown', label: 'Unknown / not listed', short: 'Unknown' },
  { value: 'autosomal-dominant', label: 'Autosomal Dominant (AD)', short: 'AD' },
  { value: 'autosomal-recessive', label: 'Autosomal Recessive (AR)', short: 'AR' },
  { value: 'x-linked', label: 'X-linked', short: 'X-linked' },
  { value: 'mitochondrial', label: 'Mitochondrial (maternal)', short: 'Mitochondrial' },
  { value: 'multifactorial', label: 'Multifactorial / Polygenic', short: 'Multifactorial' },
]

export const RELATIONSHIP_OPTIONS: readonly { value: FamilyRelationship; label: string }[] = [
  { value: 'mother', label: 'Mother' },
  { value: 'father', label: 'Father' },
  { value: 'sibling', label: 'Sibling' },
  { value: 'child', label: 'Child' },
  { value: 'maternal-grandparent', label: 'Maternal grandparent' },
  { value: 'paternal-grandparent', label: 'Paternal grandparent' },
  { value: 'maternal-aunt-uncle', label: 'Maternal aunt / uncle' },
  { value: 'paternal-aunt-uncle', label: 'Paternal aunt / uncle' },
  { value: 'cousin', label: 'Cousin' },
  { value: 'other-relative', label: 'Other biological relative' },
]

export const COMMON_PATHWAYS: readonly string[] = [
  'Connective Tissue',
  'Mitochondrial / Energy',
  'Neurological / Seizure',
  'Autonomic / Cardiac',
  'Immune / Autoimmune',
  'Metabolic / Endocrine',
  'DNA Repair / Oncology',
  'Pharmacogenomics (Drug Metabolism)',
]

export function normalizeGeneSymbol(raw: string): string {
  return raw.trim().replace(/\s+/g, '').toUpperCase()
}

export function labelFor<T extends string>(
  options: readonly { value: T; label: string }[],
  value: T | undefined,
  fallback = 'Unknown',
): string {
  if (!value) return fallback
  return options.find(o => o.value === value)?.label ?? fallback
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export function validateVariantDraft(draft: Partial<GeneticVariantEntry>): string[] {
  const errors: string[] = []
  if (!draft.gene || !normalizeGeneSymbol(draft.gene)) {
    errors.push('Gene symbol is required (for example, HBB or CFTR).')
  }
  if (!draft.variantText || !draft.variantText.trim()) {
    errors.push('Variant / change text is required (copy it verbatim from the lab report).')
  }
  if (draft.scope === 'family' && !draft.relationship) {
    errors.push('Select a biological relationship for a family variant.')
  }
  if (draft.classificationDate && !ISO_DATE_RE.test(draft.classificationDate)) {
    errors.push('Classification date must be YYYY-MM-DD.')
  }
  if (draft.vafOrHeteroplasmyPct !== undefined) {
    if (
      typeof draft.vafOrHeteroplasmyPct !== 'number' ||
      !Number.isFinite(draft.vafOrHeteroplasmyPct) ||
      draft.vafOrHeteroplasmyPct < 0 ||
      draft.vafOrHeteroplasmyPct > 100
    ) {
      errors.push('VAF / heteroplasmy percentage must be between 0 and 100.')
    }
  }
  return errors
}

/**
 * Flag older VUS or unclassified results (default >2 years old) as worth
 * checking with the lab for reclassification.
 */
export function isClassificationStale(
  classification: VariantClassification,
  classificationDate?: string,
  referenceDateIso?: string,
  yearsThreshold = 2,
): boolean {
  if (classification !== 'vus' && classification !== 'unclassified') return false
  if (!classificationDate || !ISO_DATE_RE.test(classificationDate)) return false
  const classifiedMs = new Date(`${classificationDate}T12:00:00`).getTime()
  const refMs = referenceDateIso
    ? new Date(`${referenceDateIso}T12:00:00`).getTime()
    : Date.now()
  if (!Number.isFinite(classifiedMs) || !Number.isFinite(refMs)) return false
  const diffDays = (refMs - classifiedMs) / (1000 * 60 * 60 * 24)
  return diffDays >= yearsThreshold * 365
}

/** Concise one-line clinical summary (never uses the phrase "just a carrier"). */
export function formatVariantSummary(v: GeneticVariantEntry): string {
  const parts: string[] = [`${v.gene} ${v.variantText}`]
  parts.push(labelFor(ZYGOSITY_OPTIONS, v.zygosity))
  if (v.vafOrHeteroplasmyPct !== undefined) {
    parts.push(`${v.vafOrHeteroplasmyPct}% VAF/heteroplasmy`)
  }
  const cls = CLASSIFICATION_OPTIONS.find(o => o.value === v.classification)?.short ?? v.classification
  parts.push(v.classificationDate ? `${cls} (${v.classificationDate})` : cls)
  if (v.verificationStatus && v.verificationStatus !== 'unknown') {
    const ver = VERIFICATION_OPTIONS.find(o => o.value === v.verificationStatus)?.short
    if (ver) parts.push(ver)
  }
  if (v.scope === 'family' && v.relationship) {
    parts.push(`Relative: ${labelFor(RELATIONSHIP_OPTIONS, v.relationship)}`)
  }
  return parts.join(' · ')
}
