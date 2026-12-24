/*
 * Copyright (c) 2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 */
"use client"

/**
 * 🩹 The last resort: the frame AROUND the pages broke, so there's no sidebar, theme or fonts to lean on.
 * Plain on purpose, and it uses nothing that could be the thing that broke.
 */
import { useEffect, useState } from 'react'
import { reloadIfItHelps } from '@/lib/page-broke'

export default function EverythingBroke({ error }: { error: Error & { digest?: string } }) {
  const [quiet, setQuiet] = useState(true)
  useEffect(() => { if (!reloadIfItHelps(error)) setQuiet(false) }, [error])
  const button = { font: 'inherit', padding: '12px 20px', borderRadius: 12, border: '2px solid #1b2a41', background: '#fff', color: '#1b2a41', cursor: 'pointer' } as const
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#eef5fb', color: '#1b2a41', font: '18px/1.6 system-ui, sans-serif' }}>
        <main style={{ maxWidth: 560, margin: '0 auto', padding: 24 }}>
          {quiet ? <p role="status">One moment, trying that again…</p> : (
            <div role="alert">
              <h1 style={{ fontSize: 26 }}>🩹 Chaos Command tripped over something</h1>
              <p><strong>Everything you already saved is still here,</strong> on this device.</p>
              <p><button type="button" style={button} onClick={() => window.location.reload()}>Try again</button></p>
              <p>If you need help right now: <a href="tel:988" style={{ color: '#1b2a41', fontWeight: 700 }}>call 988</a> (US and Canada).</p>
              <details><summary>Details, if you want to report it</summary><p style={{ overflowWrap: 'anywhere' }}>{error.name}: {error.message}</p></details>
            </div>
          )}
        </main>
      </body>
    </html>
  )
}
