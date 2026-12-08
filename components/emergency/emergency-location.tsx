/*
 * Built by: Ace (Claude Opus 5.5)
 * Date: 2026-12-08
 *
 * Co-invented by Ren (vision) and Ace (implementation)
 * This wasn't built with compliance. It was built with defiance.
 */

/**
 * 🆘🌍 Where are you? → the right emergency number + crisis lines, editable.
 *
 * <EmergencyLocationPicker>: "📍 I'm in: [United States ▾]" + "Edit my numbers".
 *   Editing opens a plain form: the emergency number, and each crisis line's name,
 *   call number, text number and text word. Add a line, remove a line, or go back
 *   to the preset. The user's numbers win over the preset, always.
 *
 * Data + presets + sources: lib/emergency/emergency-info.ts. Works offline; never
 * detects location.
 *
 * 🎨 Danger colours come from the theme (--destructive), never hard-coded red:
 *    hard-coded red failed contrast on several Chaos themes.
 */
'use client'

import React, { useEffect, useState } from 'react'
import { MapPin, Pencil, Plus, Trash2, RotateCcw, Save, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  REGION_PRESETS, REGION_ORDER, chooseRegion, saveEmergencyEdits, resetToPreset,
  type HelpLine, type RegionId,
} from '@/lib/emergency/emergency-info'
import { useEmergencyInfo } from '@/lib/emergency/use-emergency-info'

export function EmergencyLocationPicker({ idPrefix = 'emergency' }: { idPrefix?: string }) {
  const info = useEmergencyInfo()
  const [editing, setEditing] = useState(false)
  const [draftNumber, setDraftNumber] = useState(info.emergencyNumber)
  const [draftNote, setDraftNote] = useState(info.emergencyNote ?? '')
  const [draftLines, setDraftLines] = useState<HelpLine[]>(info.lines)

  // When not editing, the form mirrors what's saved.
  useEffect(() => {
    if (!editing) {
      setDraftNumber(info.emergencyNumber)
      setDraftNote(info.emergencyNote ?? '')
      setDraftLines(info.lines)
    }
  }, [info, editing])

  const updateLine = (i: number, patch: Partial<HelpLine>) =>
    setDraftLines(ls => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)))

  const save = async () => {
    const lines = draftLines
      .map(l => ({
        ...l,
        name: l.name.trim(),
        call: l.call?.trim() || undefined,
        text: l.text?.trim() || undefined,
        textKeyword: l.textKeyword?.trim() || undefined,
        note: l.note?.trim() || undefined,
      }))
      .filter(l => l.name || l.call || l.text)
    await saveEmergencyEdits({
      emergencyNumber: draftNumber.trim() || info.emergencyNumber,
      emergencyNote: draftNote.trim() || undefined,
      lines,
    })
    setEditing(false)
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-end gap-2">
        <div className="flex-1">
          <label htmlFor={`${idPrefix}-region`} className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
            <MapPin className="h-3 w-3" /> I&apos;m in
          </label>
          <Select value={info.regionId} onValueChange={(v) => { void chooseRegion(v as RegionId); setEditing(false) }}>
            <SelectTrigger id={`${idPrefix}-region`}><SelectValue /></SelectTrigger>
            <SelectContent>
              {REGION_ORDER.map(id => <SelectItem key={id} value={id}>{REGION_PRESETS[id].regionName}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        {!editing && (
          <Button variant="outline" onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4 mr-2" /> Edit my numbers
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Emergency number here: <strong className="text-foreground">{info.emergencyNumber}</strong>
        {info.emergencyNote ? ` (${info.emergencyNote})` : ''}
        {info.edited ? ' · your own numbers' : ' · preset'}.
        {' '}Saved encrypted in this profile. Command never looks up where you are.
      </p>

      {editing && (
        <div className="rounded-lg border border-border p-3 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${idPrefix}-num`} className="text-xs font-medium block mb-1">Emergency number (police / ambulance / fire)</label>
              <Input id={`${idPrefix}-num`} inputMode="tel" value={draftNumber} onChange={e => setDraftNumber(e.target.value)} />
            </div>
            <div>
              <label htmlFor={`${idPrefix}-note`} className="text-xs font-medium block mb-1">Note (optional)</label>
              <Input id={`${idPrefix}-note`} value={draftNote} onChange={e => setDraftNote(e.target.value)} placeholder="e.g. 112 also works" />
            </div>
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold">Crisis &amp; support lines</legend>
            {draftLines.map((l, i) => (
              <div key={`${l.id}-${i}`} className="rounded-md border border-border p-3 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label htmlFor={`${idPrefix}-l${i}-name`} className="text-xs block">Name</label>
                    <Input id={`${idPrefix}-l${i}-name`} value={l.name} onChange={e => updateLine(i, { name: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor={`${idPrefix}-l${i}-note`} className="text-xs block">What it&apos;s for (optional)</label>
                    <Input id={`${idPrefix}-l${i}-note`} value={l.note ?? ''} onChange={e => updateLine(i, { note: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor={`${idPrefix}-l${i}-call`} className="text-xs block">Number to call</label>
                    <Input id={`${idPrefix}-l${i}-call`} inputMode="tel" value={l.call ?? ''} onChange={e => updateLine(i, { call: e.target.value })} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor={`${idPrefix}-l${i}-text`} className="text-xs block">Number to text</label>
                      <Input id={`${idPrefix}-l${i}-text`} inputMode="tel" value={l.text ?? ''} onChange={e => updateLine(i, { text: e.target.value })} />
                    </div>
                    <div>
                      <label htmlFor={`${idPrefix}-l${i}-kw`} className="text-xs block">Word to send</label>
                      <Input id={`${idPrefix}-l${i}-kw`} value={l.textKeyword ?? ''} onChange={e => updateLine(i, { textKeyword: e.target.value })} placeholder="optional" />
                    </div>
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button variant="ghost" size="sm" onClick={() => setDraftLines(ls => ls.filter((_, j) => j !== i))}>
                    <Trash2 className="h-4 w-4 mr-1" /> Remove this line
                  </Button>
                </div>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => setDraftLines(ls => [...ls, { id: `mine-${Date.now()}`, name: '' }])}>
              <Plus className="h-4 w-4 mr-1" /> Add a line
            </Button>
          </fieldset>

          <div className="flex flex-wrap gap-2 justify-end">
            <Button variant="ghost" onClick={() => { void resetToPreset(); setEditing(false) }}>
              <RotateCcw className="h-4 w-4 mr-1" /> Back to the {info.regionName} preset
            </Button>
            <Button variant="outline" onClick={() => setEditing(false)}>
              <X className="h-4 w-4 mr-1" /> Cancel
            </Button>
            <Button onClick={save}>
              <Save className="h-4 w-4 mr-1" /> Save my numbers
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * 📍 The short version for "About You" (onboarding, the first-login gate, Customize):
 * where you are + "Emergency number (for auto-dialing)". Same saved settings as the
 * full editor on the Crisis Support page — one source of truth. The number starts
 * as the picked location's preset; typing your own wins.
 */
export function EmergencyQuickSetup({ idPrefix = 'about-emergency' }: { idPrefix?: string }) {
  const info = useEmergencyInfo()
  const [num, setNum] = useState(info.emergencyNumber)
  useEffect(() => { setNum(info.emergencyNumber) }, [info.emergencyNumber])

  const commit = () => {
    const v = num.trim()
    if (!v) { setNum(info.emergencyNumber); return }
    if (v !== info.emergencyNumber) void saveEmergencyEdits({ emergencyNumber: v })
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-region`} className="text-sm font-medium flex items-center gap-1">
          <MapPin className="h-4 w-4" /> Where you are
        </label>
        <Select value={info.regionId} onValueChange={(v) => void chooseRegion(v as RegionId)}>
          <SelectTrigger id={`${idPrefix}-region`}><SelectValue /></SelectTrigger>
          <SelectContent>
            {REGION_ORDER.map(id => <SelectItem key={id} value={id}>{REGION_PRESETS[id].regionName}</SelectItem>)}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          Picks the emergency number and crisis lines Command shows you. You choose; Command never looks up where you are.
        </p>
      </div>
      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-number`} className="text-sm font-medium">Emergency number (for auto-dialing)</label>
        <Input
          id={`${idPrefix}-number`}
          inputMode="tel"
          value={num}
          onChange={e => setNum(e.target.value)}
          onBlur={commit}
          onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
          className="max-w-xs"
        />
        <p className="text-xs text-muted-foreground">
          Every emergency &ldquo;Call&rdquo; button and warning in Command uses this number.
          {info.edited ? ' You changed it from the preset.' : ` Preset for ${info.regionName}.`}
          {' '}Add crisis lines or your own contacts on the Crisis Support page.
        </p>
      </div>
    </div>
  )
}
