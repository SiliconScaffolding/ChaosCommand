/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Lumen (Gemini)
 *
 * 🧬 Known Genetic Variants — Manage → Genetics (/genetics).
 * Two separate drawers: "My Known Variants" and "Family Known Variants".
 * Strictly on-device, encrypted with the user's PIN, and OFF doctor/attorney
 * printouts by default because US GINA protections do not cover life,
 * disability, or long-term care insurance.
 */

"use client"

import React, { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import AppCanvas from "@/components/app-canvas"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { EditEntryButton, DeleteEntryButton } from "@/components/ui/entry-actions"
import { TagInput } from "@/components/tag-input"
import { useDailyData, CATEGORIES, formatDateForStorage, getCurrentTimestamp } from "@/lib/database"
import { getDB } from "@/lib/database/dexie-db"
import { useToast } from "@/hooks/use-toast"
import { ArrowLeft, Dna, Edit, Plus, ShieldAlert, Trash2, Users, AlertTriangle } from "lucide-react"
import {
  MY_VARIANTS_SUBCATEGORY,
  FAMILY_VARIANTS_SUBCATEGORY,
  ZYGOSITY_OPTIONS,
  PARENT_ORIGIN_OPTIONS,
  CLASSIFICATION_OPTIONS,
  VERIFICATION_OPTIONS,
  INHERITANCE_OPTIONS,
  RELATIONSHIP_OPTIONS,
  COMMON_PATHWAYS,
  normalizeGeneSymbol,
  labelFor,
  validateVariantDraft,
  isClassificationStale,
  type GeneticVariantEntry,
  type VariantScope,
  type VariantZygosity,
  type ParentOfOrigin,
  type VariantClassification,
  type VerificationStatus,
  type InheritanceMode,
  type FamilyRelationship,
  type FamilyTestingStatus,
} from "@/lib/genetics/variant-types"

function classificationTone(cls: VariantClassification): string {
  if (cls === "pathogenic" || cls === "likely-pathogenic") return "bg-destructive/15 text-destructive border-destructive/30"
  if (cls === "vus" || cls === "risk-factor") return "bg-warning/15 text-warning border-warning/30"
  if (cls === "benign" || cls === "likely-benign") return "bg-success/15 text-success border-success/30"
  return "bg-muted text-muted-foreground border-border"
}

function verificationTone(ver: VerificationStatus): string {
  if (ver === "possible-artifact" || ver === "possibly-mosaic") return "bg-warning/15 text-warning border-warning/30"
  if (ver === "germline-confirmed" || ver === "igv-confirmed") return "bg-primary/15 text-primary border-primary/30"
  return "bg-muted text-muted-foreground border-border"
}

export default function GeneticsPage() {
  const { saveData, getAllCategoryData } = useDailyData()
  const { toast } = useToast()

  const [activeTab, setActiveTab] = useState<VariantScope>("self")
  const [myVariants, setMyVariants] = useState<GeneticVariantEntry[]>([])
  const [familyVariants, setFamilyVariants] = useState<GeneticVariantEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")

  // Modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<GeneticVariantEntry | null>(null)
  const [scope, setScope] = useState<VariantScope>("self")
  const [gene, setGene] = useState("")
  const [variantText, setVariantText] = useState("")
  const [zygosity, setZygosity] = useState<VariantZygosity>("heterozygous")
  const [vafPct, setVafPct] = useState("")
  const [parentOfOrigin, setParentOfOrigin] = useState<ParentOfOrigin>("unknown")
  const [classification, setClassification] = useState<VariantClassification>("vus")
  const [classificationDate, setClassificationDate] = useState("")
  const [labOrTest, setLabOrTest] = useState("")
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>("unknown")
  const [verificationNotes, setVerificationNotes] = useState("")
  const [inheritanceMode, setInheritanceMode] = useState<InheritanceMode>("unknown")
  const [pathways, setPathways] = useState<string[]>([])
  const [associatedSymptoms, setAssociatedSymptoms] = useState<string[]>([])
  const [relationship, setRelationship] = useState<FamilyRelationship>("sibling")
  const [relationshipNote, setRelationshipNote] = useState("")
  const [familyTested, setFamilyTested] = useState<FamilyTestingStatus>("tested")
  const [familySharesSymptoms, setFamilySharesSymptoms] = useState(false)
  const [notes, setNotes] = useState("")
  const [formErrors, setFormErrors] = useState<string[]>([])

  const loadAll = async () => {
    setLoading(true)
    try {
      const rows = await getAllCategoryData(CATEGORIES.USER)
      const mine: GeneticVariantEntry[] = []
      const fam: GeneticVariantEntry[] = []
      for (const r of rows as any[]) {
        if (r.metadata?.deleted_at) continue
        if (r.subcategory?.startsWith(`${MY_VARIANTS_SUBCATEGORY}-`)) {
          const parsed = typeof r.content === "string" ? JSON.parse(r.content) : r.content
          if (parsed?.id) mine.push(parsed as GeneticVariantEntry)
        } else if (r.subcategory?.startsWith(`${FAMILY_VARIANTS_SUBCATEGORY}-`)) {
          const parsed = typeof r.content === "string" ? JSON.parse(r.content) : r.content
          if (parsed?.id) fam.push(parsed as GeneticVariantEntry)
        }
      }
      mine.sort((a, b) => a.gene.localeCompare(b.gene))
      fam.sort((a, b) => a.gene.localeCompare(b.gene))
      setMyVariants(mine)
      setFamilyVariants(fam)
    } catch (err) {
      console.error("Failed to load genetic variants:", err)
      toast({ title: "Loading error", description: "Could not load genetic variants.", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const openNew = (targetScope: VariantScope) => {
    setEditing(null)
    setScope(targetScope)
    setGene("")
    setVariantText("")
    setZygosity("heterozygous")
    setVafPct("")
    setParentOfOrigin("unknown")
    setClassification("vus")
    setClassificationDate("")
    setLabOrTest("")
    setVerificationStatus("unknown")
    setVerificationNotes("")
    setInheritanceMode("unknown")
    setPathways([])
    setAssociatedSymptoms([])
    setRelationship("sibling")
    setRelationshipNote("")
    setFamilyTested("tested")
    setFamilySharesSymptoms(false)
    setNotes("")
    setFormErrors([])
    setModalOpen(true)
  }

  const openEdit = (entry: GeneticVariantEntry) => {
    setEditing(entry)
    setScope(entry.scope)
    setGene(entry.gene)
    setVariantText(entry.variantText)
    setZygosity(entry.zygosity)
    setVafPct(entry.vafOrHeteroplasmyPct !== undefined ? String(entry.vafOrHeteroplasmyPct) : "")
    setParentOfOrigin(entry.parentOfOrigin ?? "unknown")
    setClassification(entry.classification)
    setClassificationDate(entry.classificationDate ?? "")
    setLabOrTest(entry.labOrTest ?? "")
    setVerificationStatus(entry.verificationStatus)
    setVerificationNotes(entry.verificationNotes ?? "")
    setInheritanceMode(entry.inheritanceMode ?? "unknown")
    setPathways(entry.pathways ?? [])
    setAssociatedSymptoms(entry.associatedSymptoms ?? [])
    setRelationship(entry.relationship ?? "sibling")
    setRelationshipNote(entry.relationshipNote ?? "")
    setFamilyTested(entry.familyTested ?? "tested")
    setFamilySharesSymptoms(Boolean(entry.familySharesSymptoms))
    setNotes(entry.notes ?? "")
    setFormErrors([])
    setModalOpen(true)
  }

  const togglePathway = (p: string) => {
    setPathways(prev => (prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]))
  }

  const handleSave = async () => {
    const parsedVaf = vafPct.trim() === "" ? undefined : Number(vafPct)
    const draft: Partial<GeneticVariantEntry> = {
      scope,
      gene: normalizeGeneSymbol(gene),
      variantText: variantText.trim(),
      zygosity,
      vafOrHeteroplasmyPct: parsedVaf,
      parentOfOrigin: parentOfOrigin !== "unknown" ? parentOfOrigin : undefined,
      classification,
      classificationDate: classificationDate.trim() || undefined,
      labOrTest: labOrTest.trim() || undefined,
      verificationStatus,
      verificationNotes: verificationNotes.trim() || undefined,
      inheritanceMode: inheritanceMode !== "unknown" ? inheritanceMode : undefined,
      pathways: pathways.length > 0 ? pathways : undefined,
      associatedSymptoms: associatedSymptoms.length > 0 ? associatedSymptoms : undefined,
      ...(scope === "family"
        ? {
            relationship,
            relationshipNote: relationshipNote.trim() || undefined,
            familyTested,
            familySharesSymptoms: familySharesSymptoms || undefined,
          }
        : {}),
      notes: notes.trim() || undefined,
    }

    const errors = validateVariantDraft(draft)
    if (errors.length > 0) {
      setFormErrors(errors)
      return
    }

    const now = getCurrentTimestamp()
    const id = editing?.id ?? `var-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const fullEntry: GeneticVariantEntry = {
      ...(draft as Omit<GeneticVariantEntry, "id" | "createdAt" | "updatedAt">),
      id,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    }
    const prefix = scope === "self" ? MY_VARIANTS_SUBCATEGORY : FAMILY_VARIANTS_SUBCATEGORY
    const storageDate = editing?.createdAt
      ? formatDateForStorage(new Date(editing.createdAt))
      : formatDateForStorage(new Date())

    try {
      await saveData(storageDate, CATEGORIES.USER, `${prefix}-${id}`, fullEntry, [
        "genetics",
        fullEntry.gene.toLowerCase(),
      ])
      setModalOpen(false)
      setEditing(null)
      await loadAll()
      toast({
        title: editing ? "Variant updated" : "Variant saved",
        description: `${fullEntry.gene} ${fullEntry.variantText} saved locally.`,
      })
    } catch (err) {
      console.error("Failed to save genetic variant:", err)
      toast({ title: "Save error", description: "Could not save variant.", variant: "destructive" })
    }
  }

  const handleDelete = async (entry: GeneticVariantEntry) => {
    const prefix = entry.scope === "self" ? MY_VARIANTS_SUBCATEGORY : FAMILY_VARIANTS_SUBCATEGORY
    try {
      const database = getDB()
      const record = await database.daily_data
        .where("subcategory")
        .equals(`${prefix}-${entry.id}`)
        .first()
      if (record && record.id != null) {
        await database.daily_data.update(record.id, {
          metadata: {
            ...(record.metadata ?? {}),
            created_at: record.metadata?.created_at ?? getCurrentTimestamp(),
            updated_at: getCurrentTimestamp(),
            deleted_at: getCurrentTimestamp(),
          },
        })
      }
      await loadAll()
      toast({ title: "Variant removed", description: `${entry.gene} removed from ${entry.scope === "self" ? "My Known Variants" : "Family Known Variants"}.` })
    } catch (err) {
      console.error("Failed to delete variant:", err)
      toast({ title: "Delete error", description: "Could not remove variant.", variant: "destructive" })
    }
  }

  const filterList = (list: GeneticVariantEntry[]) => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return list
    return list.filter(v =>
      v.gene.toLowerCase().includes(q) ||
      v.variantText.toLowerCase().includes(q) ||
      (v.labOrTest && v.labOrTest.toLowerCase().includes(q)) ||
      (v.pathways || []).some(p => p.toLowerCase().includes(q)) ||
      (v.associatedSymptoms || []).some(s => s.toLowerCase().includes(q)) ||
      (v.notes && v.notes.toLowerCase().includes(q))
    )
  }

  const filteredMine = useMemo(() => filterList(myVariants), [myVariants, searchQuery])
  const filteredFamily = useMemo(() => filterList(familyVariants), [familyVariants, searchQuery])

  const renderVariantCard = (v: GeneticVariantEntry) => {
    const clsInfo = CLASSIFICATION_OPTIONS.find(c => c.value === v.classification)
    const verInfo = VERIFICATION_OPTIONS.find(x => x.value === v.verificationStatus)
    const inhInfo = INHERITANCE_OPTIONS.find(x => x.value === v.inheritanceMode)
    const staleVus = isClassificationStale(v.classification, v.classificationDate)
    const entryLabel = `${v.gene} ${v.variantText}`

    return (
      <Card key={v.id} className="border-border">
        <CardContent className="pt-4 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-base font-bold font-mono tracking-tight">{v.gene}</span>
                <code className="text-xs px-1.5 py-0.5 rounded bg-muted text-foreground break-all">
                  {v.variantText}
                </code>
                {v.scope === "family" && v.relationship && (
                  <Badge variant="secondary">
                    {labelFor(RELATIONSHIP_OPTIONS, v.relationship)}
                    {v.relationshipNote ? ` (${v.relationshipNote})` : ""}
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <Badge variant="outline" className={classificationTone(v.classification)}>
                  {clsInfo?.short ?? v.classification}
                  {v.classificationDate ? ` · ${v.classificationDate}` : ""}
                </Badge>
                <Badge variant="outline">
                  {labelFor(ZYGOSITY_OPTIONS, v.zygosity)}
                </Badge>
                {v.vafOrHeteroplasmyPct !== undefined && (
                  <Badge variant="outline">{v.vafOrHeteroplasmyPct}% VAF/heteroplasmy</Badge>
                )}
                {inhInfo && v.inheritanceMode && v.inheritanceMode !== "unknown" && (
                  <Badge variant="outline">{inhInfo.short}</Badge>
                )}
                {verInfo && v.verificationStatus !== "unknown" && (
                  <Badge variant="outline" className={verificationTone(v.verificationStatus)}>
                    {verInfo.short}
                  </Badge>
                )}
                {v.scope === "family" && v.familyTested && v.familyTested !== "unknown" && (
                  <Badge variant="outline">{v.familyTested === "tested" ? "Lab tested" : "Inferred"}</Badge>
                )}
                {v.scope === "family" && v.familySharesSymptoms && (
                  <Badge variant="outline">Shares related symptoms</Badge>
                )}
              </div>
            </div>
            <div className="flex gap-1 shrink-0">
              <EditEntryButton what={entryLabel} variant="ghost" size="sm" onClick={() => openEdit(v)}>
                <Edit className="h-4 w-4" />
              </EditEntryButton>
              <DeleteEntryButton what={entryLabel} variant="ghost" size="sm" onClick={() => handleDelete(v)}>
                <Trash2 className="h-4 w-4" />
              </DeleteEntryButton>
            </div>
          </div>

          {staleVus && (
            <div className="flex items-center gap-1.5 text-xs text-warning bg-warning/10 border border-warning/30 rounded px-2.5 py-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Classified {v.classificationDate} (over 2 years ago) — worth checking with your lab or ClinVar for reclassification.
              </span>
            </div>
          )}

          <div className="text-xs text-muted-foreground space-y-1">
            {v.parentOfOrigin && v.parentOfOrigin !== "unknown" && (
              <div><strong>Origin:</strong> {labelFor(PARENT_ORIGIN_OPTIONS, v.parentOfOrigin)}</div>
            )}
            {v.labOrTest && <div><strong>Lab / Test:</strong> {v.labOrTest}</div>}
            {v.verificationNotes && <div><strong>Verification notes:</strong> {v.verificationNotes}</div>}
            {v.notes && <div className="text-foreground/90 pt-0.5">{v.notes}</div>}
          </div>

          {((v.pathways && v.pathways.length > 0) || (v.associatedSymptoms && v.associatedSymptoms.length > 0)) && (
            <div className="flex flex-wrap gap-1 pt-1">
              {(v.pathways || []).map(p => (
                <Badge key={`p-${p}`} variant="secondary" className="text-xs">{p}</Badge>
              ))}
              {(v.associatedSymptoms || []).map(s => (
                <Badge key={`s-${s}`} variant="outline" className="text-xs">{s}</Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    )
  }

  return (
    <AppCanvas currentPage="work-life">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2">
            <Dna className="h-7 w-7 text-primary" aria-hidden="true" />
            <h1 className="text-2xl font-bold text-foreground">Known Genetic Variants</h1>
          </div>
          <p className="text-muted-foreground">
            Keep your own findings and family findings in separate drawers — exact lab notation, copy count, classification date, and verification status.
          </p>
        </header>

        {/* Privacy & GINA Insurance Safety Notice */}
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="py-3.5 flex items-start gap-3 text-xs text-muted-foreground">
            <ShieldAlert className="h-4 w-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-foreground font-medium">
                On-device only · Off printouts by default
              </p>
              <p>
                Genetic records stay encrypted on your device and are <strong>never</strong> included on doctor or attorney printouts unless you explicitly turn them on. In the US, GINA does not cover life, disability, or long-term care insurance. Family variants belong to someone else&apos;s DNA — we ask for a relationship, never a name.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Search + Add */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[200px]">
            <Label htmlFor="variants-search" className="sr-only">Filter variants</Label>
            <Input
              id="variants-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by gene, variant, pathway, symptom, or lab..."
            />
          </div>
          <Button onClick={() => openNew(activeTab)}>
            <Plus className="h-4 w-4 mr-1.5" aria-hidden="true" />
            Add {activeTab === "self" ? "My Variant" : "Family Variant"}
          </Button>
        </div>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as VariantScope)}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="self" className="flex items-center gap-1.5">
              <Dna className="h-4 w-4" aria-hidden="true" />
              My Known Variants ({myVariants.length})
            </TabsTrigger>
            <TabsTrigger value="family" className="flex items-center gap-1.5">
              <Users className="h-4 w-4" aria-hidden="true" />
              Family Known Variants ({familyVariants.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="self" className="space-y-3 mt-4">
            {loading ? (
              <Card><CardContent className="py-8 text-center text-muted-foreground">Loading…</CardContent></Card>
            ) : filteredMine.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center space-y-2 text-muted-foreground">
                  <Dna className="h-8 w-8 mx-auto opacity-50" aria-hidden="true" />
                  <p className="font-medium text-foreground">
                    {myVariants.length === 0 ? "No personal variants logged yet" : "No matching personal variants"}
                  </p>
                  <p className="text-sm">
                    Record the gene, exact change as written on your lab report, copy count, classification date, and verification status.
                  </p>
                </CardContent>
              </Card>
            ) : (
              filteredMine.map(renderVariantCard)
            )}
          </TabsContent>

          <TabsContent value="family" className="space-y-3 mt-4">
            {loading ? (
              <Card><CardContent className="py-8 text-center text-muted-foreground">Loading…</CardContent></Card>
            ) : filteredFamily.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center space-y-2 text-muted-foreground">
                  <Users className="h-8 w-8 mx-auto opacity-50" aria-hidden="true" />
                  <p className="font-medium text-foreground">
                    {familyVariants.length === 0 ? "No family variants logged yet" : "No matching family variants"}
                  </p>
                  <p className="text-sm">
                    Keep relatives&apos; findings separate from your own DNA using a relationship label (no names needed).
                  </p>
                </CardContent>
              </Card>
            ) : (
              filteredFamily.map(renderVariantCard)
            )}
          </TabsContent>
        </Tabs>

        <div className="flex justify-center pt-2">
          <Button variant="outline" asChild>
            <Link href="/manage">
              <ArrowLeft className="h-4 w-4 mr-2" aria-hidden="true" />
              Back to Manage
            </Link>
          </Button>
        </div>
      </div>

      {/* Add / Edit Variant Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Dna className="h-5 w-5 text-primary" aria-hidden="true" />
              {editing ? "Edit" : "Add"} {scope === "self" ? "My Known Variant" : "Family Known Variant"}
            </DialogTitle>
            <DialogDescription>
              Copy the variant verbatim from the lab report. Leave blank anything not stated on the report.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {formErrors.length > 0 && (
              <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive space-y-1">
                {formErrors.map((err, i) => <div key={i}>{err}</div>)}
              </div>
            )}

            {scope === "family" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-md border border-border bg-muted/30 p-3">
                <div className="space-y-1.5">
                  <Label htmlFor="var-relationship">Biological relationship *</Label>
                  <Select value={relationship} onValueChange={(v) => setRelationship(v as FamilyRelationship)}>
                    <SelectTrigger id="var-relationship"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {RELATIONSHIP_OPTIONS.map(r => (
                        <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="var-rel-note">Optional note (no name needed)</Label>
                  <Input
                    id="var-rel-note"
                    value={relationshipNote}
                    onChange={(e) => setRelationshipNote(e.target.value)}
                    placeholder="e.g. older sibling, maternal side"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="var-fam-tested">How known?</Label>
                  <Select value={familyTested} onValueChange={(v) => setFamilyTested(v as FamilyTestingStatus)}>
                    <SelectTrigger id="var-fam-tested"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="tested">Lab tested</SelectItem>
                      <SelectItem value="inferred">Inferred from family testing</SelectItem>
                      <SelectItem value="unknown">Unknown</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2 pt-5">
                  <Checkbox
                    id="var-fam-symptoms"
                    checked={familySharesSymptoms}
                    onCheckedChange={(v) => setFamilySharesSymptoms(Boolean(v))}
                  />
                  <Label htmlFor="var-fam-symptoms" className="cursor-pointer font-normal text-sm">
                    Has related symptoms
                  </Label>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="var-gene">Gene symbol *</Label>
                <Input
                  id="var-gene"
                  value={gene}
                  onChange={(e) => setGene(e.target.value)}
                  placeholder="e.g. HBB, CFTR, LDLR"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="var-text">Change (exact lab notation) *</Label>
                <Input
                  id="var-text"
                  value={variantText}
                  onChange={(e) => setVariantText(e.target.value)}
                  placeholder="e.g. c.1234G>A (p.Arg412Gln)"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="var-zygosity">Copies / Zygosity</Label>
                <Select value={zygosity} onValueChange={(v) => setZygosity(v as VariantZygosity)}>
                  <SelectTrigger id="var-zygosity"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ZYGOSITY_OPTIONS.map(z => (
                      <SelectItem key={z.value} value={z.value}>{z.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="var-origin">Parent of origin (when known)</Label>
                <Select value={parentOfOrigin} onValueChange={(v) => setParentOfOrigin(v as ParentOfOrigin)}>
                  <SelectTrigger id="var-origin"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PARENT_ORIGIN_OPTIONS.map(p => (
                      <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="var-classification">Lab classification</Label>
                <Select value={classification} onValueChange={(v) => setClassification(v as VariantClassification)}>
                  <SelectTrigger id="var-classification"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CLASSIFICATION_OPTIONS.map(c => (
                      <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="var-class-date">Date classified (optional)</Label>
                <Input
                  id="var-class-date"
                  type="date"
                  value={classificationDate}
                  onChange={(e) => setClassificationDate(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="var-verification">Verification / confidence</Label>
                <Select value={verificationStatus} onValueChange={(v) => setVerificationStatus(v as VerificationStatus)}>
                  <SelectTrigger id="var-verification"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {VERIFICATION_OPTIONS.map(x => (
                      <SelectItem key={x.value} value={x.value}>{x.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="var-inheritance">Inheritance mode</Label>
                <Select value={inheritanceMode} onValueChange={(v) => setInheritanceMode(v as InheritanceMode)}>
                  <SelectTrigger id="var-inheritance"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {INHERITANCE_OPTIONS.map(x => (
                      <SelectItem key={x.value} value={x.value}>{x.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="var-vaf">VAF / heteroplasmy % (optional)</Label>
                <Input
                  id="var-vaf"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={vafPct}
                  onChange={(e) => setVafPct(e.target.value)}
                  placeholder="e.g. 25"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="var-lab">Lab / test name (optional)</Label>
                <Input
                  id="var-lab"
                  value={labOrTest}
                  onChange={(e) => setLabOrTest(e.target.value)}
                  placeholder="e.g. Clinical WGS, GeneDx panel"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="var-ver-notes">Verification notes (optional)</Label>
              <Input
                id="var-ver-notes"
                value={verificationNotes}
                onChange={(e) => setVerificationNotes(e.target.value)}
                placeholder="e.g. confirmed in IGV, or blood vs saliva VAF difference"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Pathways / body systems (optional)</Label>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_PATHWAYS.map(p => {
                  const selected = pathways.includes(p)
                  return (
                    <Button
                      key={p}
                      type="button"
                      size="sm"
                      variant={selected ? "default" : "outline"}
                      aria-pressed={selected}
                      onClick={() => togglePathway(p)}
                      className="h-7 text-xs"
                    >
                      {p}
                    </Button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Associated symptoms / conditions (optional)</Label>
              <TagInput
                value={associatedSymptoms}
                onChange={setAssociatedSymptoms}
                placeholder="Add symptom or condition tag..."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="var-notes">Notes (optional)</Label>
              <Textarea
                id="var-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Clinician notes, re-analysis date, literature links..."
              />
            </div>

            <div className="flex gap-2 pt-2">
              <Button onClick={handleSave} className="flex-1">
                {editing ? "Save Changes" : "Save Variant"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)} className="flex-1">
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AppCanvas>
  )
}
