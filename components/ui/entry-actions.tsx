/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * ✏️🗑️ THE EDIT AND DELETE BUTTONS, shared by every tracker's history.
 *
 * They look exactly like the plain icon buttons they replaced. What they add:
 *   - a spoken name that says which entry: "Edit pain entry, Dec 23, 2:15 PM"
 *   - Delete always asks first. It used to remove a medical record the instant it
 *     was pressed, sitting right beside an Edit button that sounded the same.
 *
 *     <EditEntryButton what="pain entry" entry={entry} variant="ghost" onClick={() => onEdit(entry)}>
 *       <Edit className="h-4 w-4" />
 *     </EditEntryButton>
 *
 * `asksItself` is for the few places whose own delete code already asks, so nobody
 * gets asked twice.
 */
'use client'

import * as React from 'react'
import { Button, type ButtonProps } from '@/components/ui/button'
import { confirmAsync } from '@/components/ui/confirm-host'
import { entryName, type EntryLike } from '@/lib/utils/entry-label'

interface EntryButtonProps extends Omit<ButtonProps, 'onClick'> {
  /** what it is, in plain words: "pain entry", "provider Dr. Smith" */
  what: string
  /** the entry, so the name can say when it was */
  entry?: EntryLike | object | null
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => unknown
}

export const EditEntryButton = React.forwardRef<HTMLButtonElement, EntryButtonProps>(
  ({ what, entry, onClick, ...props }, ref) => (
    <Button ref={ref} aria-label={`Edit ${entryName(what, entry)}`} onClick={onClick} {...props} />
  )
)
EditEntryButton.displayName = 'EditEntryButton'

export const DeleteEntryButton = React.forwardRef<HTMLButtonElement, EntryButtonProps & { asksItself?: boolean }>(
  ({ what, entry, onClick, asksItself = false, ...props }, ref) => {
    const name = entryName(what, entry)
    // The page may refresh while the question is on screen (a sync, say). Run the
    // newest version of the delete, not the one from before the question.
    const latest = React.useRef(onClick)
    latest.current = onClick
    return (
      <Button
        ref={ref}
        aria-label={`Delete ${name}`}
        onClick={async (event) => {
          if (!asksItself) {
            event.stopPropagation()
            const yes = await confirmAsync({
              title: `Delete ${name}?`,
              description: 'This cannot be undone.',
              confirmText: 'Delete',
              destructive: true,
            })
            if (!yes) return
          }
          latest.current?.(event)
        }}
        {...props}
      />
    )
  }
)
DeleteEntryButton.displayName = 'DeleteEntryButton'
