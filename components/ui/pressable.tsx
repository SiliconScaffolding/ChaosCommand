/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * 👆⌨️ THINGS YOU CAN PRESS, with a mouse, a finger, a keyboard or a screen reader.
 *
 * Cards and chips here used to be plain boxes with an onClick. A plain box works for
 * a mouse and is invisible to the Tab key, so somebody who can't see the screen could
 * not open the Body and Mind trackers, Crisis Support included.
 *
 *   <CardTitleLink href="/pain">Pain</CardTitleLink>      the title is a real link, and
 *                                                         the whole card stays clickable
 *   <CardTitleButton onClick={...}>Nature</CardTitleButton>   same, for things that open here
 *   <ToggleChip pressed={on} onClick={...}>Cramps</ToggleChip>   says "Cramps, pressed"
 *   <RemoveChip name={tag} onClick={...}>{tag} ×</RemoveChip>    says "Remove cramps"
 *
 * Put `relative` on the <Card> around a CardTitleLink or CardTitleButton, and
 * `relative z-10` on any other button in that card so it stays on top.
 *
 * Why role="button" on a <div> and not a real <button>: several themes restyle every
 * <button> on the page (Glitter, Ace, High Contrast), which would repaint the chips and
 * card titles people already know. This gives the same behaviour and leaves the look alone.
 */
'use client'

import * as React from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { badgeVariants, type BadgeProps } from '@/components/ui/badge'

const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'

/** The title's own invisible click area grows to cover its card. */
const COVERS_CARD =
  "after:absolute after:inset-0 after:content-[''] after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"

/** Enter and Space press it, exactly like a button. */
export function pressWithKeys(event: React.KeyboardEvent<HTMLElement>) {
  if (event.target !== event.currentTarget) return // a real control inside handles its own keys
  if (event.key !== 'Enter' && event.key !== ' ') return
  event.preventDefault() // Space would scroll the page
  if (!event.repeat) event.currentTarget.click()
}

export const Pressable = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} role="button" tabIndex={0} onKeyDown={pressWithKeys} className={cn(FOCUS_RING, className)} {...props} />
  )
)
Pressable.displayName = 'Pressable'

/** Backup for the grown click area. Ace's theme animates its headings, and a browser quirk
 *  then traps that area inside the title. So the card also passes its own clicks along,
 *  unless the click was on the title itself or on some other control. */
function usePassCardClicks() {
  const title = React.useRef<HTMLElement | null>(null)
  React.useEffect(() => {
    const card = title.current?.closest<HTMLElement>('.relative')
    if (!card) return
    const onClick = (event: MouseEvent) => {
      const hit = event.target as Element | null
      if (event.defaultPrevented || hit?.closest('a, button, input, select, textarea, label, [role="button"], [role="dialog"]')) return
      title.current?.click()
    }
    card.addEventListener('click', onClick)
    return () => card.removeEventListener('click', onClick)
  }, [])
  return title
}

export function CardTitleLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const title = usePassCardClicks()
  // No "card" in this class name: themes style anything whose class contains that word,
  // and one of those styles traps the click area inside the title too.
  // .title-stays-title (chaos-themes.css) keeps the title colour; themes repaint plain links.
  return <Link ref={title as React.RefObject<HTMLAnchorElement>} href={href} className={cn('title-stays-title', COVERS_CARD, className)}>{children}</Link>
}

export const CardTitleButton = React.forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement>>(
  ({ className, children, ...props }, forwarded) => {
    const title = usePassCardClicks()
    return (
      <span
        ref={(node) => {
          title.current = node
          if (typeof forwarded === 'function') forwarded(node)
          else if (forwarded) forwarded.current = node
        }}
        role="button"
        tabIndex={0}
        onKeyDown={pressWithKeys}
        className={cn(COVERS_CARD, className)}
        {...props}
      >
        {children}
      </span>
    )
  }
)
CardTitleButton.displayName = 'CardTitleButton'

/** A choice you can turn on and off. Looks like the Badge it replaced. */
export function ToggleChip({ pressed, variant, className, ...props }: BadgeProps & { pressed: boolean }) {
  return (
    <Pressable
      aria-pressed={pressed}
      className={cn(badgeVariants({ variant: variant ?? (pressed ? 'default' : 'outline') }), className)}
      {...props}
    />
  )
}

/** A chip that just does something when pressed (fills in a name, say). */
export function PressChip({ variant, className, ...props }: BadgeProps) {
  return <Pressable className={cn(badgeVariants({ variant }), className)} {...props} />
}

/** A chip that goes away when pressed. */
export function RemoveChip({ name, variant, className, ...props }: BadgeProps & { name: string }) {
  return (
    <Pressable
      aria-label={`Remove ${name}`}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}
