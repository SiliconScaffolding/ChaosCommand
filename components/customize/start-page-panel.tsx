/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 🏠 The "Open to…" picker on Customize. One dropdown, saved per PIN the moment you
 * change it. Home (Command Zone) is the default. The logic lives in lib/start-page.ts.
 */
"use client"

import { useEffect, useState } from "react"
import { getPref, setPref, removePref } from "@/lib/prefs"
import { START_PAGE_KEY, startPageOptions, resolveStartPage } from "@/lib/start-page"

export default function StartPagePanel() {
  const [choice, setChoice] = useState<string>("")
  const options = startPageOptions()

  // Read after mount: prefs are per PIN and live in the browser, not on the server.
  useEffect(() => {
    setChoice(resolveStartPage(getPref(START_PAGE_KEY)) ?? "")
  }, [])

  const save = (value: string) => {
    setChoice(value)
    if (value) setPref(START_PAGE_KEY, value)
    else removePref(START_PAGE_KEY)
  }

  return (
    <div className="space-y-3">
      <label htmlFor="start-page" className="block text-sm font-medium">
        When I sign in, open to:
      </label>
      <select
        id="start-page"
        value={choice}
        onChange={e => save(e.target.value)}
        className="w-full rounded-md border bg-background px-3 py-2 text-base"
      >
        <option value="">Home (Command Zone)</option>
        {options.map(o => (
          <option key={o.path} value={o.path}>{o.name}</option>
        ))}
      </select>
      <p className="text-sm text-muted-foreground">
        Only for this PIN. The Home button still takes you Home any time. 💜
      </p>
    </div>
  )
}
