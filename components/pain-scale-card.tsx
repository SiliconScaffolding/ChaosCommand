/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 📏 MY PAIN SCALE: the editor, on About You (Ren, 2026-12-13 08:53 / 08:55).
 *
 * Real questions, each answered with a short real-life example, because "that tells a doctor
 * and triage WAY more than a random number does" (Ren). Every box is optional, nothing is
 * required, and skipping it all simply means no block on the printouts.
 *
 * Kept in its own encrypted USER row (lib/services/pain-scale.ts has the shape, the cleanup and
 * the printed wording). The live preview underneath is EXACTLY what the doctor PDF and the
 * medical summary print, from the same function, so what you see is what they read.
 */
'use client'

import React, { useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Plus, Trash2, Ruler } from 'lucide-react'
import { useDailyData, CATEGORIES } from '@/lib/database'
import {
  PAIN_SCALE_STORE_DATE, PAIN_SCALE_SUBCATEGORY, PAIN_SCALE_TITLE, PROMPTED_LEVELS,
  normalizePainScale, painScaleLines, cleanLevel,
  type PainScale, type TenExists, type PromptedLevel,
} from '@/lib/services/pain-scale'

/** what each prompted number's box suggests, softly (placeholders, never defaults) */
const PROMPT_HINTS: Record<PromptedLevel, string> = {
  3: 'e.g. sore after a long day',
  5: 'e.g. a sprained ankle',
  7: "e.g. can't follow a conversation",
  9: 'e.g. kidney stones',
}

/** the form keeps numbers as text while typing ("6." is a fine thing to be halfway through) */
interface Draft {
  baselineValue: string
  baselineExample: string
  prompted: Partial<Record<PromptedLevel, string>>
  tenExists: TenExists
  tenExample: string
  extra: { value: string; label: string }[]
  note: string
}

function toDraft(s: PainScale): Draft {
  return {
    baselineValue: s.baseline?.value !== undefined ? String(s.baseline.value) : '',
    baselineExample: s.baseline?.example ?? '',
    prompted: { ...(s.prompted ?? {}) },
    tenExists: s.ten?.exists ?? '',
    tenExample: s.ten?.example ?? '',
    extra: (s.extra ?? []).map(a => ({ value: String(a.value), label: a.label })),
    note: s.note ?? '',
  }
}

function fromDraft(d: Draft): PainScale {
  return normalizePainScale({
    baseline: { value: d.baselineValue, example: d.baselineExample },
    prompted: d.prompted,
    ten: { exists: d.tenExists, example: d.tenExample },
    extra: d.extra.map(a => ({ value: a.value, label: a.label })),
    note: d.note,
  })
}

const EMPTY: Draft = toDraft({})

export default function PainScaleCard() {
  const { saveData, getSpecificData, isLoading } = useDailyData()
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')

  useEffect(() => {
    if (isLoading) return
    getSpecificData(PAIN_SCALE_STORE_DATE, CATEGORIES.USER, PAIN_SCALE_SUBCATEGORY)
      .then((rec: any) => { if (rec?.content) setDraft(toDraft(normalizePainScale(rec.content))) })
      .catch(() => { /* nothing saved yet reads the same as an empty scale */ })
  }, [isLoading]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch: Partial<Draft>) => { setDraft(d => ({ ...d, ...patch })); setStatus('idle') }
  const preview = painScaleLines(fromDraft(draft))
  // a typed number outside 0–10 is said gently, next to its box, and simply isn't saved
  const badNumber = (v: string) => v.trim() !== '' && cleanLevel(v) === undefined

  const save = async () => {
    setStatus('saving')
    try {
      await saveData(PAIN_SCALE_STORE_DATE, CATEGORIES.USER, PAIN_SCALE_SUBCATEGORY, JSON.stringify(fromDraft(draft)))
      setStatus('saved')
    } catch {
      setStatus('error')
    }
  }

  return (
    <Card className="p-6" data-testid="pain-scale-card">
      <div className="flex items-center gap-2 mb-2">
        <Ruler className="h-5 w-5" aria-hidden="true" />
        <h2 className="text-xl font-semibold">My pain scale</h2>
      </div>
      <p className="text-sm text-[var(--text-muted)] mb-4">
        Everyone&apos;s 1&ndash;10 is different. A few real-life examples tell a doctor what <em>your</em> numbers
        mean. Answer any, all, or none; whatever you fill in prints on your doctor reports and medical summary.
      </p>

      <div className="space-y-5">
        <fieldset className="space-y-2">
          <legend className="font-medium">Where is your everyday (baseline) pain?</legend>
          <div className="flex flex-wrap gap-2 items-start">
            <div className="w-24">
              <Label htmlFor="ps-baseline-value" className="sr-only">Baseline number, 0 to 10</Label>
              <Input id="ps-baseline-value" inputMode="decimal" placeholder="0–10" value={draft.baselineValue}
                aria-invalid={badNumber(draft.baselineValue)} data-testid="ps-baseline-value"
                onChange={e => set({ baselineValue: e.target.value })} />
            </div>
            <div className="flex-1 min-w-[12rem]">
              <Label htmlFor="ps-baseline-example" className="sr-only">What your everyday pain is like</Label>
              <Input id="ps-baseline-example" placeholder="what it's like (optional)" maxLength={120}
                value={draft.baselineExample} data-testid="ps-baseline-example"
                onChange={e => set({ baselineExample: e.target.value })} />
            </div>
          </div>
          {badNumber(draft.baselineValue) && <p className="text-sm text-[var(--text-muted)]">Numbers from 0 to 10 only; this one won&apos;t be saved.</p>}
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="font-medium">What is a 3 for you? A 5? A 7? A 9?</legend>
          {PROMPTED_LEVELS.map(lvl => (
            <div key={lvl} className="flex items-center gap-2">
              <Label htmlFor={`ps-${lvl}`} className="w-8 text-right font-semibold">{lvl}</Label>
              <Input id={`ps-${lvl}`} placeholder={PROMPT_HINTS[lvl]} maxLength={120}
                value={draft.prompted[lvl] ?? ''} data-testid={`ps-prompt-${lvl}`}
                onChange={e => set({ prompted: { ...draft.prompted, [lvl]: e.target.value } })} />
            </div>
          ))}
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="font-medium">Does 10 exist for you? If so, what is it?</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Does 10 exist for you?">
            {([['yes', 'Yes'], ['not-yet', 'Not felt it yet'], ['no', 'No'], ['', 'Skip']] as [TenExists, string][]).map(([k, label]) => (
              <Button key={k || 'skip'} type="button" size="sm" role="radio" aria-checked={draft.tenExists === k}
                variant={draft.tenExists === k ? 'default' : 'outline'} data-testid={`ps-ten-${k || 'skip'}`}
                onClick={() => set({ tenExists: k })}>{label}</Button>
            ))}
          </div>
          {(draft.tenExists === 'yes' || draft.tenExists === 'not-yet') && (
            <div>
              <Label htmlFor="ps-ten-example" className="sr-only">What a 10 is, or would be</Label>
              <Input id="ps-ten-example" maxLength={120} data-testid="ps-ten-example"
                placeholder={draft.tenExists === 'yes' ? 'what was it?' : 'what would it be? (optional)'}
                value={draft.tenExample} onChange={e => set({ tenExample: e.target.value })} />
            </div>
          )}
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="font-medium">Any other moments to pin to a number? <span className="font-normal text-[var(--text-muted)]">(optional)</span></legend>
          {draft.extra.map((a, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className="w-20">
                <Label htmlFor={`ps-extra-v-${i}`} className="sr-only">Number, 0 to 10</Label>
                <Input id={`ps-extra-v-${i}`} inputMode="decimal" placeholder="6.5" value={a.value}
                  aria-invalid={badNumber(a.value)} data-testid={`ps-extra-value-${i}`}
                  onChange={e => set({ extra: draft.extra.map((x, j) => j === i ? { ...x, value: e.target.value } : x) })} />
              </div>
              <div className="flex-1">
                <Label htmlFor={`ps-extra-l-${i}`} className="sr-only">What it was</Label>
                <Input id={`ps-extra-l-${i}`} placeholder="e.g. kidney stones" maxLength={120} value={a.label}
                  data-testid={`ps-extra-label-${i}`}
                  onChange={e => set({ extra: draft.extra.map((x, j) => j === i ? { ...x, label: e.target.value } : x) })} />
              </div>
              <Button type="button" variant="ghost" size="sm" aria-label={`Remove this one`}
                onClick={() => set({ extra: draft.extra.filter((_, j) => j !== i) })}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          ))}
          {draft.extra.length < 12 && (
            <Button type="button" variant="outline" size="sm" className="gap-1" data-testid="ps-add-extra"
              onClick={() => set({ extra: [...draft.extra, { value: '', label: '' }] })}>
              <Plus className="h-3 w-3" aria-hidden="true" /> Add one
            </Button>
          )}
        </fieldset>

        <div className="space-y-1">
          <Label htmlFor="ps-note">Anything else a doctor should know about your numbers? <span className="text-[var(--text-muted)]">(optional)</span></Label>
          <Input id="ps-note" maxLength={240} placeholder='e.g. "my numbers run lower than most"' value={draft.note}
            data-testid="ps-note" onChange={e => set({ note: e.target.value })} />
        </div>

        {/* 👀 exactly what prints, from the same function the PDF and summary use */}
        <div className="rounded-md border p-3 text-sm" aria-live="polite" data-testid="ps-preview">
          <p className="font-medium mb-1">{PAIN_SCALE_TITLE}</p>
          {preview.length
            ? <ul className="space-y-0.5">{preview.map((l, i) => <li key={i}>{l}</li>)}</ul>
            : <p className="text-[var(--text-muted)]">Nothing yet. Left empty, nothing prints.</p>}
        </div>

        <div className="flex items-center gap-3">
          <Button type="button" onClick={save} disabled={status === 'saving'} data-testid="ps-save">
            {status === 'saving' ? 'Saving…' : 'Save my pain scale'}
          </Button>
          <span role="status" className="text-sm text-[var(--text-muted)]" data-testid="ps-status">
            {status === 'saved' ? 'Saved.' : status === 'error' ? "Couldn't save just now. Your answers are still here; try again." : ''}
          </span>
        </div>
      </div>
    </Card>
  )
}
