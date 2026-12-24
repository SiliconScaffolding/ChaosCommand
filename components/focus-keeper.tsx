/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * 🧭 FOCUS KEEPER: nobody gets dropped.
 *
 * If you use a keyboard or a screen reader, "focus" is where you are. When the thing
 * you're on disappears (a page redraws after saving, a deleted entry goes away, a form
 * replaces the cards), the browser quietly puts you back at the very top of the page,
 * and you have to find your place all over again.
 *
 * This watches for that, and only that:
 *   1. page changed   → says the page's name and puts you on its heading
 *   2. your spot vanished → the same button if the page drew it again, otherwise the
 *                       nearest heading
 * If you've already moved on yourself, or a dialog is open, it leaves you alone. It
 * never scrolls the page.
 */
'use client'

import { useEffect, useLayoutEffect } from 'react'
import { usePathname } from 'next/navigation'
import { pageTitle } from '@/lib/page-titles'
import { MAIN_ID, dialogIsOpen, findHeading, focusHeading, focusIsLost, focusQuietly, topDialog } from '@/lib/utils/focus-home'

/** Enough to recognise the "same" control after a redraw. */
const fingerprint = (el: Element) => {
  const name = (el.getAttribute('aria-label') || el.id || el.textContent || '').trim().slice(0, 80)
  return name ? `${el.tagName}|${el.getAttribute('role') || ''}|${name}` : ''
}

export default function FocusKeeper() {
  const pathname = usePathname()

  // Before paint, so Next's own page announcer picks up the new title.
  useLayoutEffect(() => { document.title = pageTitle(pathname) }, [pathname])

  // 1. A new page
  useEffect(() => {
    const cameFrom = document.activeElement
    let tries = 0
    const timer = setInterval(() => {
      const userMoved = !focusIsLost() && document.activeElement !== cameFrom
      if (userMoved || dialogIsOpen() || ++tries > 60) { clearInterval(timer); return }
      const heading = findHeading()
      if (!heading && tries < 60) return // still loading
      clearInterval(timer)
      if (heading) focusQuietly(heading)
      else { const main = document.getElementById(MAIN_ID); if (main) focusQuietly(main) }
    }, 50)
    return () => clearInterval(timer)
  }, [pathname])

  // 2. The spot you were on disappeared
  useEffect(() => {
    let last: { el: Element; above: Element[]; print: string } | null = null
    let timer: ReturnType<typeof setInterval> | null = null
    const stop = () => { if (timer) clearInterval(timer); timer = null }

    const remember = (event: FocusEvent) => {
      const el = event.target
      if (!(el instanceof Element)) return
      const above: Element[] = []
      for (let up = el.parentElement; up; up = up.parentElement) above.push(up)
      last = { el, above, print: fingerprint(el) }
      stop()
    }

    const rescue = () => {
      if (timer || !last || last.el.isConnected || !focusIsLost()) return
      const lost = last
      let waited = 0
      timer = setInterval(() => {
        waited += 60
        if (!focusIsLost()) { stop(); return }
        // Two dialogs can be open at once (first launch in a browser). When the top one
        // closes, you belong in the one underneath.
        if (dialogIsOpen()) {
          const dialog = topDialog()
          if (dialog && waited >= 240) { stop(); focusQuietly(dialog) }
          else if (waited > 4000) stop()
          return
        }
        const around = lost.above.find(a => a.isConnected && a !== document.body) ?? document.getElementById(MAIN_ID)
        const same = lost.print && around &&
          [...around.querySelectorAll<HTMLElement>(lost.el.tagName)].find(e => fingerprint(e) === lost.print && !e.hasAttribute('disabled'))
        if (same) { stop(); focusQuietly(same); return }
        if (waited < 400) return // give a redraw the chance to finish
        for (let up: Element | null = around ?? null; up; up = up.parentElement) {
          if (focusHeading(up)) { stop(); return }
          if (up.id === MAIN_ID) break
        }
        if (waited > 4000) stop()
      }, 60)
    }

    const watcher = new MutationObserver(rescue)
    watcher.observe(document.body, { childList: true, subtree: true })
    document.addEventListener('focusin', remember)
    return () => { watcher.disconnect(); document.removeEventListener('focusin', remember); stop() }
  }, [])

  return null
}
