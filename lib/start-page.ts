/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 🏠 "Open to…": which page you land on after you sign in.
 *
 * Ren, 2026-12-24: "what if we added in settings 'which page do you want to open to
 * automatically on log in'? Cause maybe if you only use 2 trackers, or you don't like
 * Command Zone, you could do Routines." It's the laundry-basket rule: the basket goes
 * where the clothes land. The app opens where you actually go.
 *
 * This file is only the pure logic (which pages you can pick, and checking a saved
 * choice is still a real page), so it can be tested without a browser. The saving is
 * per PIN, through getPref/setPref, in the Customize card and in app-wrapper.
 */

import { PAGE_TITLES } from './page-titles'

/** The per-PIN pref that holds the chosen page (a path like '/routines'). */
export const START_PAGE_KEY = 'chaos-start-page'

/** Pages that make no sense to wake up on: setup, sign-out, dev pages, and the
 *  middle of a routine (that one needs a routine picked first). */
export const NOT_A_START_PAGE = new Set([
  '/',             // Home is the default, so it's the "no choice made" option, not a list item
  '/onboarding',
  '/logout',
  '/test-pins',
  '/theme-lab',
  '/routines/run',
])

export interface StartPageOption {
  path: string
  name: string
}

/** Every page you can pick, A to Z by its spoken name. */
export function startPageOptions(): StartPageOption[] {
  return Object.entries(PAGE_TITLES)
    .filter(([path]) => !NOT_A_START_PAGE.has(path) && !path.includes('['))
    .map(([path, name]) => ({ path, name }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Turn a saved choice into somewhere to go, or null for "stay on Home".
 * A page that was renamed or removed since it was picked just falls back to Home,
 * so nobody signs in to a 404.
 */
export function resolveStartPage(saved: string | null | undefined): string | null {
  if (!saved) return null
  return startPageOptions().some(o => o.path === saved) ? saved : null
}
