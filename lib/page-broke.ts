/*
 * Copyright (c) 2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 */
/**
 * 🩹 When a page breaks. Two jobs:
 *   1. If a piece of the app just didn't download (shaky Wi-Fi, a dropped request), reload once by itself.
 *   2. Never loop: a second failure soon after shows the screen instead of reloading forever.
 */

const LAST_RELOAD = 'chaos-last-rescue-reload'
const TOO_SOON_MS = 60_000

/** Did a piece of the app fail to download? (As opposed to a real bug.) */
export function isMissingPiece(error: { name?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  return error.name === 'ChunkLoadError' || /Loading (CSS )?chunk [\w-]+ failed|dynamically imported module|Importing a module script failed/i.test(error.message ?? '')
}

/** May we reload by ourselves? Yes for a missing piece, once a minute at most. */
export function mayReload(error: { name?: string; message?: string } | null | undefined, lastReload: number, now: number): boolean {
  return isMissingPiece(error) && !(now - lastReload < TOO_SOON_MS)
}

/** Reload if that's likely to fix it. Returns true when it's reloading, so the screen can stay quiet. */
export function reloadIfItHelps(error: { name?: string; message?: string }): boolean {
  try {
    const last = Number(sessionStorage.getItem(LAST_RELOAD)) || 0
    if (!mayReload(error, last, Date.now())) return false
    sessionStorage.setItem(LAST_RELOAD, String(Date.now()))
  } catch {
    return false // no way to remember that we reloaded, so don't risk a loop
  }
  window.location.reload()
  return true
}
