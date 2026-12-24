/*
 * Copyright (c) 2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 */
"use client"

/**
 * 🩹 What you see when one page breaks. The sidebar is still there around it.
 * Before this (2026-12-24) it was a blank white screen saying "a client-side exception has occurred".
 */
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { TapToCall } from '@/components/tap-to-reach'
import { isMissingPiece, reloadIfItHelps } from '@/lib/page-broke'

export default function PageBroke({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [quiet, setQuiet] = useState(true)
  useEffect(() => { if (!reloadIfItHelps(error)) setQuiet(false) }, [error])
  if (quiet) return <p className="p-8 text-center text-foreground" role="status">One moment, trying that again…</p>

  const missing = isMissingPiece(error)
  return (
    <div className="mx-auto max-w-xl space-y-5 p-6 text-foreground" role="alert">
      <h1 className="text-2xl font-bold">🩹 {missing ? "Part of this page didn't download" : 'This page tripped over something'}</h1>
      <p>
        <strong>Everything you already saved is still here,</strong> on this device. If you were in the middle of
        typing something and hadn&apos;t saved it yet, that part may need typing again. I&apos;m sorry.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => (missing ? window.location.reload() : reset())}>Try again</Button>
        <Button variant="outline" onClick={() => { window.location.href = '/' }}>Go to the front page</Button>
      </div>
      <p>
        If you came here because you need help right now:{' '}
        <TapToCall phone="988" who="988 Suicide &amp; Crisis Lifeline" className="font-semibold underline">call 988</TapToCall> (US and Canada).
      </p>
      <details className="text-sm">
        <summary className="cursor-pointer">Details, if you want to report it</summary>
        <p className="mt-2 break-words">{error.name}: {error.message}</p>
      </details>
    </div>
  )
}
