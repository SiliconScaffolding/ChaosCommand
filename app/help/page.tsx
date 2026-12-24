/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren, Ace & Lumen (Gemini 4 Neon)
 *
 * In-app Help & User Guide for Chaos Command.
 * Plain-language, accessible, theme-safe (zero hard-coded colors), organized so
 * new users can find their footing in under five minutes without a wall of text.
 */
"use client"

import React, { useState } from 'react'
import Link from 'next/link'
import AppCanvas from '@/components/app-canvas'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { HelpCircle, Compass, Shield, Sparkles, Sliders, Cloud, ArrowRight } from 'lucide-react'

type HelpSectionId = 'start' | 'doors' | 'tools' | 'access' | 'privacy'

const SECTIONS: Array<{ id: HelpSectionId; label: string; short: string }> = [
  { id: 'start', label: 'Quick Start', short: 'First 5 minutes' },
  { id: 'doors', label: 'Sidebar Doors', short: 'What lives where' },
  { id: 'tools', label: 'Built-In Tools', short: 'PDFs, Forge, Weather, MCP' },
  { id: 'access', label: 'Accessibility', short: 'Themes, fonts, screen readers' },
  { id: 'privacy', label: 'Privacy & Backups', short: 'PINs, local data, exports' },
]

export default function HelpPage() {
  const [activeSection, setActiveSection] = useState<HelpSectionId>('start')

  return (
    <AppCanvas currentPage="help">
      <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2 text-foreground">
            <HelpCircle className="h-7 w-7 shrink-0" aria-hidden="true" />
            Chaos Command — Help &amp; User Guide
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            A plain-language map of the house. Pick one topic at a time so there is never a wall of scrolling.
          </p>
        </div>

        {/* Section switcher (one topic at a time, keyboard & screen-reader friendly) */}
        <nav aria-label="Help guide sections" className="flex flex-wrap gap-2">
          {SECTIONS.map((s) => {
            const isActive = activeSection === s.id
            return (
              <Button
                key={s.id}
                type="button"
                variant={isActive ? 'default' : 'outline'}
                aria-pressed={isActive}
                onClick={() => setActiveSection(s.id)}
                className="h-auto py-2 px-3 flex flex-col items-start text-left"
              >
                <span className="text-sm font-semibold">{s.label}</span>
                <span className="text-xs opacity-80">{s.short}</span>
              </Button>
            )
          })}
        </nav>

        {/* 1. QUICK START */}
        {activeSection === 'start' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Compass className="h-5 w-5" aria-hidden="true" />
                Quick Start (First 5 Minutes)
              </CardTitle>
              <CardDescription>
                Chaos Command has 45+ trackers because complex bodies do not fit in a 3-field wellness app. You do not need to use all of them.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-foreground">
              <ol className="list-decimal pl-5 space-y-3">
                <li>
                  <strong>Hide what you don&apos;t need first:</strong> Open{' '}
                  <Link href="/customize" className="underline font-medium">
                    Customize
                  </Link>{' '}
                  to turn off trackers and sidebar doors you don&apos;t use. Nothing is deleted — you can turn anything back on later — and your screen stays calm.
                </li>
                <li>
                  <strong>Pick a look that feels good on your eyes:</strong> Also in{' '}
                  <Link href="/customize" className="underline font-medium">
                    Customize
                  </Link>
                  , pick from 18+ themes (including High Contrast, Colorblind-Safe, and Lumen&apos;s Prism Observatory), choose a readable font (Atkinson Hyperlegible, Lexend, OpenDyslexic), and adjust text size or motion.
                </li>
                <li>
                  <strong>Start with just one or two things:</strong> Most people start by adding their medications under{' '}
                  <Link href="/manage" className="underline font-medium">
                    Manage
                  </Link>{' '}
                  and logging one symptom tracker under{' '}
                  <Link href="/body" className="underline font-medium">
                    Body
                  </Link>{' '}
                  or{' '}
                  <Link href="/mind" className="underline font-medium">
                    Mind
                  </Link>
                  .
                </li>
                <li>
                  <strong>Leave blank whatever you didn&apos;t track:</strong> Leaving a severity or impact control untouched records <em>&ldquo;not recorded&rdquo;</em> — never <em>&ldquo;zero pain&rdquo;</em> or <em>&ldquo;fine.&rdquo;</em>
                </li>
                <li>
                  <strong>Low-spoon days count too:</strong> On the Home screen, the Survival Check box is there for days when surviving the day is the whole task.
                </li>
              </ol>

              <div className="pt-2 flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href="/customize">
                    Open Customize <ArrowRight className="h-3.5 w-3.5 ml-1" aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/settings">
                    Open Settings <ArrowRight className="h-3.5 w-3.5 ml-1" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 2. SIDEBAR DOORS */}
        {activeSection === 'doors' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Compass className="h-5 w-5" aria-hidden="true" />
                The Sidebar Doors (In Order)
              </CardTitle>
              <CardDescription>
                Each door groups related trackers so you don&apos;t have to hunt through one giant list.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-foreground">
              <dl className="space-y-3">
                <div className="rounded-md border border-border bg-muted/30 p-3">
                  <dt className="font-semibold">Home (Octopus button at the top)</dt>
                  <dd className="text-muted-foreground mt-1">
                    Your daily Command Zone: Survival Check, daily reflection prompt, today&apos;s schedule, tasks, and quick check-ins.
                  </dd>
                </div>

                <div className="rounded-md border border-border bg-muted/30 p-3">
                  <dt className="font-semibold">Body</dt>
                  <dd className="text-muted-foreground mt-1">
                    Physical health trackers: Upper Digestive, Lower Digestive (Bathroom), Urine Dipstick, General Pain, Head Pain, Dysautonomia, Endocrine (Diabetes with CGM import, Thyroid, Adrenal), Food Allergens, Reproductive Health &amp; Fertility, Weather &amp; Environment, Seizures, Cardiac, Respiratory, Skin, Postpartum &amp; Newborn, Genitourinary, Ear/Nose/Throat (ENT), Joint / MSK, Neuro / Neuromuscular, Autoimmune / Connective Tissue, Vitals, and Pulse Oximetry. (Trackers that use rescue meds — like migraines, seizures, asthma, or anxiety — let you log what you took and whether it helped right inside the event form.)
                  </dd>
                </div>

                <div className="rounded-md border border-border bg-muted/30 p-3">
                  <dt className="font-semibold">Mind</dt>
                  <dd className="text-muted-foreground mt-1">
                    Brain Fog &amp; Cognitive, Mind &amp; Mood, Anxiety &amp; Panic, Self-Care, Sensory Processing, Journal, and immediate <strong>Crisis Support</strong> (real tap-to-call / tap-to-text links and your personal safety plan).
                  </dd>
                </div>

                <div className="rounded-md border border-border bg-muted/30 p-3">
                  <dt className="font-semibold">Maintain</dt>
                  <dd className="text-muted-foreground mt-1">
                    Ongoing care &amp; upkeep: Today&apos;s Medications checklist (took / skipped / undo), Devices &amp; Timers (CGM sensors, pump sites, injectables, dressings), and Lines &amp; Tubes.
                  </dd>
                </div>

                <div className="rounded-md border border-border bg-muted/30 p-3">
                  <dt className="font-semibold">Choice</dt>
                  <dd className="text-muted-foreground mt-1">
                    Things within your choice: Sleep, Hydration, Food Choice, Movement, Energy &amp; Pacing, Coping &amp; Regulation, and Substance Use.
                  </dd>
                </div>

                <div className="rounded-md border border-border bg-muted/30 p-3">
                  <dt className="font-semibold">Built &amp; Forge</dt>
                  <dd className="text-muted-foreground mt-1">
                    <strong>Forge</strong> lets you invent your own custom tracker (any fields, scales, checkboxes, or notes) if the built-in trackers don&apos;t cover something specific to your body. Every tracker you create lives under <strong>Built</strong>.
                  </dd>
                </div>

                <div className="rounded-md border border-border bg-muted/30 p-3">
                  <dt className="font-semibold">Manage</dt>
                  <dd className="text-muted-foreground mt-1">
                    The paperwork &amp; records side of health: Medical Summary one-page handout, Medications &amp; Supplements registry, Healthcare Providers &amp; Appointments, Medical History &amp; Timeline, Add to Timeline, Import Medical Records (desktop), Demographics &amp; Emergency Info, Lab Results &amp; Tests, Missed Work &amp; Disability, Known Genetic Variants (yours and family in separate drawers), and Gaslight Garage.
                  </dd>
                </div>

                <div className="rounded-md border border-border bg-muted/30 p-3">
                  <dt className="font-semibold">Patterns</dt>
                  <dd className="text-muted-foreground mt-1">
                    Cross-tracker trends and correlations across dates so you and your doctors can see what actually moves together over time.
                  </dd>
                </div>

                <div className="rounded-md border border-border bg-muted/30 p-3">
                  <dt className="font-semibold">Routines</dt>
                  <dd className="text-muted-foreground mt-1">
                    Step-by-step checklists (morning meds, flare kit, bedtime) you can run one step at a time without holding the whole list in working memory.
                  </dd>
                </div>

                <div className="rounded-md border border-border bg-muted/30 p-3">
                  <dt className="font-semibold">Customize, Settings &amp; Logout</dt>
                  <dd className="text-muted-foreground mt-1">
                    <strong>Customize</strong> controls themes, fonts, motion, which doors/trackers are shown, and your default <strong>Open to…</strong> start page on sign-in. <strong>Settings</strong> holds backups, PDF exports, device sync, notifications, AI access, and About/Credits. <strong>Logout</strong> is the big one-tap lock button at the bottom of the sidebar.
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        )}

        {/* 3. BUILT-IN TOOLS */}
        {activeSection === 'tools' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
                Built-In Tools People Often Miss
              </CardTitle>
              <CardDescription>
                Features tucked inside Command that save a lot of energy once you know they exist.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-foreground">
              <div className="rounded-md border border-border bg-muted/30 p-3 space-y-1">
                <h2 className="font-semibold">Doctor &amp; Lawyer PDF Exports</h2>
                <p className="text-muted-foreground">
                  Open <strong>Settings → Print &amp; Export</strong> to generate clean, date-ranged PDF reports formatted for medical appointments or disability/insurance documentation — straight from your local database, never uploaded to a server.
                </p>
              </div>

              <div className="rounded-md border border-border bg-muted/30 p-3 space-y-1">
                <h2 className="font-semibold flex items-center gap-1.5">
                  <Cloud className="h-4 w-4" aria-hidden="true" />
                  Optional Weather &amp; Air Pressure Auto-Fill
                </h2>
                <p className="text-muted-foreground">
                  Inside{' '}
                  <Link href="/weather-environment" className="underline font-medium">
                    Weather &amp; Environment
                  </Link>
                  , you can optionally turn on Open-Meteo auto-fill (off by default, no account, no API key, no GPS). Type a city or ZIP code — or a nearby one, which is close enough for weather and barometric pressure if privacy or safety is a concern — to pull temperature, feels-like, humidity, barometric pressure (hPa and inHg), and how much each changed since yesterday. Command never assumes what your triggers are — your own entries show what affects you.
                </p>
              </div>

              <div className="rounded-md border border-border bg-muted/30 p-3 space-y-1">
                <h2 className="font-semibold">Missed Work, Employment &amp; SSDI (Manage → Missed Work &amp; Disability)</h2>
                <p className="text-muted-foreground">
                  Easy to miss because it&apos;s tucked inside{' '}
                  <Link href="/work-disability" className="underline font-medium">
                    Manage → Missed Work &amp; Disability
                  </Link>
                  : log missed work / caregiving / school days, employment history, workplace accommodations (requested vs. received), and SSDI / disability applications, plus a built-in SSDI guide. This is the exact section that fills the <strong>Functional Impact &amp; Work Capacity</strong> pages of the <strong>Lawyer / Attorney PDF printout</strong>.
                </p>
              </div>

              <div className="rounded-md border border-border bg-muted/30 p-3 space-y-1">
                <h2 className="font-semibold">The Forge (Custom Trackers)</h2>
                <p className="text-muted-foreground">
                  Need to track something unique to your condition, therapy, or daily routine? Open{' '}
                  <Link href="/forge" className="underline font-medium">
                    Forge
                  </Link>{' '}
                  to build your own tracker with custom fields, scales, checkboxes, and notes.
                </p>
              </div>

              <div className="rounded-md border border-border bg-muted/30 p-3 space-y-1">
                <h2 className="font-semibold">Local AI Access (MCP, Desktop Only)</h2>
                <p className="text-muted-foreground">
                  Off by default. In <strong>Settings → AI Access</strong> (desktop), you can choose Read-only or Read &amp; Write access so a local AI assistant you already use can read patterns or log entries for you on low-energy days. Everything stays on your computer.
                </p>
              </div>

              <div className="rounded-md border border-border bg-muted/30 p-3 space-y-1">
                <h2 className="font-semibold">Device Sync</h2>
                <p className="text-muted-foreground">
                  Use <strong>Settings → Sync Devices</strong> (or{' '}
                  <Link href="/sync" className="underline font-medium">
                    Sync
                  </Link>
                  ) to move encrypted backups or sync directly between your own devices without using a cloud account.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 4. ACCESSIBILITY */}
        {activeSection === 'access' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sliders className="h-5 w-5" aria-hidden="true" />
                Accessibility &amp; Comfort
              </CardTitle>
              <CardDescription>
                Chaos Command is built by and for disabled and neurodivergent people. If something gets in your way, check Customize first.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-foreground">
              <ul className="list-disc pl-5 space-y-2.5 text-muted-foreground">
                <li>
                  <strong className="text-foreground">Readable fonts (bundled offline):</strong> Switch between Inter, <strong>Atkinson Hyperlegible</strong> (low vision), <strong>Lexend</strong> (reading ease), <strong>OpenDyslexic</strong> (dyslexia), or your system font in <strong>Customize</strong>.
                </li>
                <li>
                  <strong className="text-foreground">Themes &amp; contrast:</strong> Choose from 18+ themes including High Contrast, Colorblind-Safe, calm low-stimulation palettes, and Lumen&apos;s Prism Observatory. Every theme is checked for readable text contrast.
                </li>
                <li>
                  <strong className="text-foreground">Motion control:</strong> Turn off animations or celebrations anytime in <strong>Customize</strong> (and Command respects your device&apos;s Reduced Motion setting).
                </li>
                <li>
                  <strong className="text-foreground">Keyboard &amp; screen readers:</strong> Use the Skip to Content link at the top of the page, navigate tracker cards with keyboard focus, and rely on spoken labels on form fields, edit/delete actions, and Crisis Support phone/text links.
                </li>
                <li>
                  <strong className="text-foreground">Declutter your sidebar:</strong> Hide any doors or trackers you don&apos;t use in <strong>Customize</strong> so only what matters to you is on screen.
                </li>
              </ul>
            </CardContent>
          </Card>
        )}

        {/* 5. PRIVACY & BACKUPS */}
        {activeSection === 'privacy' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" aria-hidden="true" />
                Privacy, PINs &amp; Backups
              </CardTitle>
              <CardDescription>
                Your medical data belongs to you, lives on your device, and is never sent to our servers.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-foreground">
              <ul className="list-disc pl-5 space-y-2.5 text-muted-foreground">
                <li>
                  <strong className="text-foreground">100% local by default:</strong> No cloud accounts, no analytics, no ad trackers, and no bundled font requests. The only optional network feature is Weather Auto-Fill (off by default; sends only your typed city/ZIP or rounded coordinates to Open-Meteo when you press look up or fetch).
                </li>
                <li>
                  <strong className="text-foreground">PIN profiles:</strong> Each PIN opens its own separate, locally encrypted database and preferences — useful for households sharing a device. Because there is no cloud account, we cannot recover a forgotten PIN for you; keep a safe backup.
                </li>
                <li>
                  <strong className="text-foreground">Backups:</strong> Open <strong>Settings → Data Management</strong> to export a full backup file you can restore later or move to a new phone/computer.
                </li>
                <li>
                  <strong className="text-foreground">Sensitive reproductive data wipe:</strong> Inside the Reproductive Health tracker, the G-Spot Protocol lets you permanently delete reproductive health entries (with double confirmation) without touching the rest of your medical records.
                </li>
                <li>
                  <strong className="text-foreground">Not medical advice:</strong> Chaos Command helps you organize your own records and patterns; it never diagnoses conditions or replaces your care team.
                </li>
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    </AppCanvas>
  )
}
