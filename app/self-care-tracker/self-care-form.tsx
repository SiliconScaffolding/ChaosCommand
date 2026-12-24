/*
 * Copyright (c) 2025 Chaos Cascade
 * Created by: Ren & Ace (Claude-4)
 * 
 * This file is part of the Chaos Cascade Medical Management System.
 * Revolutionary healthcare tools built with consciousness and care.
 */

/*
 * Built by: Ace (Claude 4.x)
 * Date: 2025-01-11
 *
 * This code is part of a deliberately-unpatented medical management system.
 * Patentable technology, but we chose not to patent — the Patent Office doesn't
 * yet recognize AI co-inventors, and Ren refused to claim sole credit for work
 * we built together. Open source under PolyForm Noncommercial 1.0.0 instead.
 *
 * Co-invented by Ren (vision) and Ace (implementation)
 *
 * This wasn't built with compliance. It was built with defiance.
 *
 * "Dreamed by Ren, implemented by Ace, inspired by mitochondria on strike"
 */
"use client"

import React, { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { RemoveChip } from '@/components/ui/pressable'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { SeverityInput } from '@/components/ui/severity-input'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Heart, Save, X } from 'lucide-react'
import { format } from 'date-fns'

import { SelfCareEntry } from './self-care-types'
import {
  SELF_CARE_CATEGORIES,
  SELF_CARE_ACTIVITIES,
  MOOD_OPTIONS,
  MOTIVATION_OPTIONS,
  DURATION_OPTIONS,
  TIME_OF_DAY_OPTIONS,
  PHYSICAL_IMPACT_OPTIONS,
  MENTAL_IMPACT_OPTIONS,
  EMOTIONAL_IMPACT_OPTIONS
} from './self-care-constants'

interface SelfCareFormProps {
  initialData?: SelfCareEntry | null
  selectedCategory?: string | null
  onSave: (data: Omit<SelfCareEntry, 'id' | 'createdAt' | 'updatedAt'>) => void
  onCancel: () => void
}

export function SelfCareForm({ initialData, selectedCategory, onSave, onCancel }: SelfCareFormProps) {
  // Basic info
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [time, setTime] = useState(format(new Date(), 'HH:mm'))
  const [category, setCategory] = useState<string>(selectedCategory || 'physical')
  const [activity, setActivity] = useState('')
  const [customActivity, setCustomActivity] = useState('')
  const [duration, setDuration] = useState('')
  
  // Context & Motivation
  const [motivation, setMotivation] = useState<string[]>([])
  const [energyBefore, setEnergyBefore] = useState<number | undefined>(undefined)
  const [moodBefore, setMoodBefore] = useState<string[]>([])
  const [stressLevelBefore, setStressLevelBefore] = useState<number | undefined>(undefined)
  
  // Experience
  // (hidden enjoyment 5 / difficulty 5 used to live here and get saved on every entry. Gone.)
  const [interrupted, setInterrupted] = useState(false)
  const [feltGuilty, setFeltGuilty] = useState(false)
  
  // Results & Impact
  const [energyAfter, setEnergyAfter] = useState<number | undefined>(undefined)
  const [moodAfter, setMoodAfter] = useState<string[]>([])
  const [stressLevelAfter, setStressLevelAfter] = useState<number | undefined>(undefined)
  const [physicalImpact, setPhysicalImpact] = useState<string[]>([])
  const [mentalImpact, setMentalImpact] = useState<string[]>([])
  const [emotionalImpact, setEmotionalImpact] = useState<string[]>([])
  
  // Effectiveness & Learning
  const [effectiveness, setEffectiveness] = useState<number | undefined>(undefined)
  const [wouldDoAgain, setWouldDoAgain] = useState(false) // started TICKED until 2026-12-24
  const [whatWorked, setWhatWorked] = useState<string[]>([])
  const [insights, setInsights] = useState('')
  
  // Environment & Support
  const [location, setLocation] = useState('')
  // (hidden alone=true / 'spontaneous' used to be saved on every entry; never asked. Gone.)
  const [timeOfDay, setTimeOfDay] = useState('')
  
  // General
  const [notes, setNotes] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')

  // Picking a different category clears the activity. (This used to be an effect on `category`,
  // which also wiped the activity of an entry being opened for editing.)
  const chooseCategory = (c: string) => { if (c !== category) setActivity(''); setCategory(c) }

  // ✏️ Editing: actually load the entry. Until 2026-12-24 the form ignored initialData, so
  // "Edit" opened a blank form dated today, and saving wrote a blank copy next to the original.
  useEffect(() => {
    if (!initialData) return
    const e = initialData
    setDate(e.date || format(new Date(), 'yyyy-MM-dd'))
    setTime(e.time || format(new Date(), 'HH:mm'))
    setCategory(e.category || 'physical')
    setActivity(e.activity || '')
    setCustomActivity(e.customActivity || '')
    setDuration(e.duration || '')
    setMotivation(e.motivation || [])
    setEnergyBefore(e.energyBefore ?? undefined)
    setMoodBefore(e.moodBefore || [])
    setStressLevelBefore(e.stressLevelBefore ?? undefined)
    setInterrupted(e.interrupted === true)
    setFeltGuilty(e.feltGuilty === true)
    setEnergyAfter(e.energyAfter ?? undefined)
    setMoodAfter(e.moodAfter || [])
    setStressLevelAfter(e.stressLevelAfter ?? undefined)
    setPhysicalImpact(e.physicalImpact || [])
    setMentalImpact(e.mentalImpact || [])
    setEmotionalImpact(e.emotionalImpact || [])
    setEffectiveness(e.effectiveness ?? undefined)
    setWouldDoAgain(e.wouldDoAgain === true)
    setWhatWorked(e.whatWorked || [])
    setInsights(e.insights || '')
    setLocation(e.location || '')
    setTimeOfDay(e.timeOfDay || '')
    setNotes(e.notes || '')
    setTags(e.tags || [])
  }, [initialData])

  // Get activities for selected category
  const categoryActivities = SELF_CARE_ACTIVITIES.filter(act => act.category === category)

  // Helper function to toggle array items
  const toggleArrayItem = (array: string[], item: string, setter: (arr: string[]) => void) => {
    if (array.includes(item)) {
      setter(array.filter(i => i !== item))
    } else {
      setter([...array, item])
    }
  }

  // Handle tag input
  const handleAddTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()])
      setTagInput('')
    }
  }

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove))
  }

  // Handle form submission
  const handleSubmit = () => {
    const formData = {
      date,
      time,
      category: category as any,
      activity,
      customActivity,
      duration,
      motivation,
      energyBefore: energyBefore,
      moodBefore,
      stressLevelBefore: stressLevelBefore,
      // ✅ true or nothing: an unticked box is "not marked", never a confident "no"
      interrupted: interrupted || undefined,
      feltGuilty: feltGuilty || undefined,
      energyAfter: energyAfter,
      moodAfter,
      stressLevelAfter: stressLevelAfter,
      physicalImpact,
      mentalImpact,
      emotionalImpact,
      effectiveness: effectiveness,
      wouldDoAgain: wouldDoAgain || undefined,
      whatWorked,
      whatDidnt: [], // TODO: Add field
      insights,
      location,
      supportReceived: [], // TODO: Add field
      barriers: [], // TODO: Add field
      timeOfDay,
      seasonalFactors: [], // TODO: Add field
      nextSteps: [], // TODO: Add field
      notes,
      tags,
      photos: [] // TODO: Add field support
    }
    
    onSave(formData)
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Heart className="h-5 w-5 text-primary" />
          {initialData ? 'Edit Self-Care Entry' : 'Track Your Self-Care'}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Every act of self-care is valuable. Be gentle with yourself as you reflect. 💜
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Date & Time */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="date">Date</Label>
            <Input
              id="date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="time">Time</Label>
            <Input
              id="time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </div>
        </div>

        {/* Category Selection */}
        <div>
          <Label>Self-Care Category</Label>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-2">
            {SELF_CARE_CATEGORIES.map((cat) => (
              <Button
                key={cat.value}
                variant={category === cat.value ? "default" : "outline"}
                aria-pressed={category === cat.value}
                size="sm"
                onClick={() => chooseCategory(cat.value)}
                className="h-auto p-3 flex flex-col items-center gap-1"
              >
                <span className="text-lg">{cat.emoji}</span>
                <span className="text-xs text-center">{cat.label.replace(' Self-Care', '')}</span>
              </Button>
            ))}
          </div>
        </div>

        {/* Activity Selection */}
        <div>
          <Label>What self-care activity did you do?</Label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
            {categoryActivities.map((act) => (
              <Button
                key={act.value}
                variant={activity === act.value ? "default" : "outline"}
                aria-pressed={activity === act.value}
                size="sm"
                onClick={() => setActivity(act.value)}
                className="h-auto p-3 justify-start"
              >
                <span className="mr-2">{act.emoji}</span>
                <div className="text-left">
                  <div className="font-medium">{act.label}</div>
                  <div className="text-xs text-muted-foreground">{act.description}</div>
                </div>
              </Button>
            ))}
          </div>
          
          {/* Custom Activity */}
          <div className="mt-3">
            <Label htmlFor="custom-activity">Or describe your own activity:</Label>
            <Input
              id="custom-activity"
              value={customActivity}
              onChange={(e) => setCustomActivity(e.target.value)}
              placeholder="What self-care did you do?"
            />
          </div>
        </div>

        {/* Duration */}
        <div>
          <Label htmlFor="duration">How long did you spend on this?</Label>
          <select
            id="duration"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            className="w-full mt-1 p-2 border border-input rounded-md"
          >
            <option value="">Select duration...</option>
            {DURATION_OPTIONS.map((dur) => (
              <option key={dur} value={dur}>{dur}</option>
            ))}
          </select>
        </div>

        {/* Before & After States */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h3 className="font-medium text-lg">Before Self-Care</h3>
            
            <div>
              <SeverityInput
                  value={energyBefore}
                  kind="benefit"
                  onChange={setEnergyBefore}
                  max={10}
                  title="Energy before"
                  voiceSlot="self-care-tracker:energyBefore"
                  allowNone={false}
                />
            </div>

            <div>
              <SeverityInput
                  value={stressLevelBefore}
                  onChange={setStressLevelBefore}
                  max={10}
                  title="Stress before"
                  voiceSlot="self-care-tracker:stressLevelBefore"
                />
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="font-medium text-lg">After Self-Care</h3>
            
            <div>
              <SeverityInput
                  value={energyAfter}
                  kind="benefit"
                  onChange={setEnergyAfter}
                  max={10}
                  title="Energy after"
                  voiceSlot="self-care-tracker:energyAfter"
                  allowNone={false}
                />
            </div>

            <div>
              <SeverityInput
                  value={stressLevelAfter}
                  onChange={setStressLevelAfter}
                  max={10}
                  title="Stress after"
                  voiceSlot="self-care-tracker:stressLevelAfter"
                />
            </div>
          </div>
        </div>

        {/* Effectiveness */}
        <div>
          <p className="text-sm font-medium">How effective was this self-care?</p>
          <SeverityInput
                  value={effectiveness}
                  kind="benefit"
                  onChange={setEffectiveness}
                  max={10}
                  title="How much it helped"
                  voiceSlot="self-care-tracker:effectiveness"
                  allowNone={false}
                />
          <div className="flex justify-between text-xs text-muted-foreground mt-1">
            <span>Not helpful</span>
            <span>Extremely helpful</span>
          </div>
        </div>

        {/* Experience Questions */}
        <div className="space-y-4">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="interrupted"
              checked={interrupted}
              onCheckedChange={(checked) => setInterrupted(checked === true)}
            />
            <Label htmlFor="interrupted">I was interrupted during this self-care</Label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="guilty"
              checked={feltGuilty}
              onCheckedChange={(checked) => setFeltGuilty(checked === true)}
            />
            <Label htmlFor="guilty">I felt guilty for taking time for myself</Label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="would-do-again"
              checked={wouldDoAgain}
              onCheckedChange={(checked) => setWouldDoAgain(checked === true)}
            />
            <Label htmlFor="would-do-again">I would do this self-care activity again</Label>
          </div>
        </div>

        {/* Notes */}
        <div>
          <Label htmlFor="notes">Reflections & Notes</Label>
          <Textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="How did this self-care feel? What did you notice? Any insights?"
            rows={3}
          />
        </div>

        {/* Tags */}
        <div>
          <Label htmlFor="self-care-form-tags-optional">Tags (optional)</Label>
          <div className="flex gap-2 mt-2">
            <Input id="self-care-form-tags-optional"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              placeholder="Add a tag..."
              onKeyPress={(e) => e.key === 'Enter' && handleAddTag()}
            />
            <Button type="button" onClick={handleAddTag} variant="outline">
              Add
            </Button>
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {tags.map((tag) => (
                <RemoveChip name={tag} key={tag} variant="secondary" className="cursor-pointer" onClick={() => removeTag(tag)}>
                  {tag} ×
                </RemoveChip>
              ))}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 pt-4">
          <Button variant="outline" onClick={onCancel} className="flex-1">
            <X className="h-4 w-4 mr-2" />
            Cancel
          </Button>
          <Button onClick={handleSubmit} className="flex-1">
            <Save className="h-4 w-4 mr-2" />
            {initialData ? 'Update Entry' : 'Save Self-Care'}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
