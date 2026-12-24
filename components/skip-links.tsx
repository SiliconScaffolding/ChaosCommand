/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * ⏭️ The first two stops on every page, invisible until you Tab to them: jump to the
 * page, or jump to the menu. (The menu comes last on the page, so without this it was
 * 48 presses of Tab from the top of Home to "Body".)
 */
'use client'

import { MAIN_ID, MENU_ID, focusHeading, focusQuietly } from '@/lib/utils/focus-home'

// (bg-background, not bg-card: some themes style anything with "card" in its class, and Basketball Court
// made these two hidden links pop out across the top of every page)
const LOOK =
  'sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-md focus:border focus:bg-background focus:px-4 focus:py-2 focus:text-foreground focus:shadow-lg'

export default function SkipLinks() {
  const toMain = (event: React.MouseEvent) => {
    event.preventDefault()
    if (!focusHeading()) { const main = document.getElementById(MAIN_ID); if (main) focusQuietly(main) }
  }
  const toMenu = (event: React.MouseEvent) => {
    event.preventDefault()
    const menu = document.getElementById(MENU_ID)
    const first = menu?.matches('button') ? menu : menu?.querySelector<HTMLElement>('a[href], button')
    first?.focus()
  }
  return (
    <>
      <a href={`#${MAIN_ID}`} className={LOOK} onClick={toMain}>Skip to page</a>
      <a href={`#${MENU_ID}`} className={LOOK} onClick={toMenu}>Skip to menu</a>
    </>
  )
}
