/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * 🧭 "Put me somewhere sensible." Moves keyboard and screen reader focus to a heading,
 * so a person hears where they are instead of being dropped at the top of the page.
 * Never scrolls: focus moves, the picture doesn't.
 */

export const MAIN_ID = 'main-content'
export const MENU_ID = 'main-menu'

const isShown = (el: Element) => el.getClientRects().length > 0

/** Focus something that isn't normally focusable, like a heading. */
export function focusQuietly(el: HTMLElement): void {
  if (!el.matches('a[href], button, input, select, textarea, [tabindex]')) {
    el.tabIndex = -1
    el.dataset.focusHome = 'true' // no outline: see globals.css
  }
  el.focus({ preventScroll: true })
}

/** The first visible heading inside `within` (or the page's h1). */
export function findHeading(within?: ParentNode | null): HTMLElement | null {
  const scope = within ?? document.getElementById(MAIN_ID) ?? document
  for (const level of ['h1', 'h2', 'h1, h2, h3, h4']) {
    const hit = [...scope.querySelectorAll<HTMLElement>(level)].find(isShown)
    if (hit) return hit
  }
  return null
}

export function focusHeading(within?: ParentNode | null): boolean {
  const heading = findHeading(within)
  if (heading) focusQuietly(heading)
  return !!heading
}

export const focusIsLost = () => !document.activeElement || document.activeElement === document.body

export const dialogIsOpen = () => !!document.querySelector('[role="dialog"], [role="alertdialog"]')

/** The open dialog a person can actually use: not one that's closing or covered by another. */
export const topDialog = () =>
  [...document.querySelectorAll<HTMLElement>('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')]
    .filter(d => !d.closest('[aria-hidden="true"]')).pop() ?? null
