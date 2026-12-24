/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 🌙 NIGHTSCOUT: read-only, one site, the person's own.
 *
 *  - OFF until the person switches it on.
 *  - Only an https:// address the person typed. No http, no logins in the address.
 *  - One request shape: GET <site>/api/v1/entries.json?count=…&find[date][$gte]=…&token=…
 *  - Redirects are refused, so the request can't be bounced to a different site.
 *  - The token is a READ-ONLY access token the person made in their Nightscout admin page.
 *    It is kept on this device only (see the card for where), never sent anywhere else.
 *
 * The fetch itself is passed in, so the goldens can check exactly what would be sent
 * without any network, and the app can choose how to reach the site (see the card).
 */

import { parseNightscoutEntries, type ParseOptions } from './parsers'
import type { ParseOutcome } from './types'

export type SiteCheck = { ok: true; site: string } | { ok: false; message: string }

/** Tidy and check the address the person typed. Returns the base URL with no trailing slash. */
export function checkSiteAddress(input: string): SiteCheck {
  let raw = String(input ?? '').trim()
  if (!raw) return { ok: false, message: 'Type your Nightscout address, starting with https://' }
  if (!/^[a-z]+:\/\//i.test(raw)) raw = `https://${raw}`
  let url: URL
  try { url = new URL(raw) } catch { return { ok: false, message: "That doesn't look like a web address." } }
  if (url.protocol !== 'https:') return { ok: false, message: 'Only https:// addresses are allowed, so your readings and token travel encrypted.' }
  if (url.username || url.password) return { ok: false, message: "Please leave the name and password out of the address; use a read-only token below instead." }
  if (url.search || url.hash) return { ok: false, message: 'Just the site address, please, without anything after a ? or #. Put the token in the token box.' }
  // The app's network permission allows exactly <site>/api/v1/entries.json, so the site has to
  // live at the top of its address. If someone pasted the API path itself, tidy it away.
  const path = url.pathname.replace(/\/api\/v1\/entries(\.json)?\/?$/i, '').replace(/\/+$/, '')
  if (path) return { ok: false, message: 'Just the main site address, please (like https://your-site.example.org), with nothing after the last slash.' }
  return { ok: true, site: url.origin }
}

/** The one URL we ever request. */
export function entriesUrl(site: string, token: string, fromMs: number, toMs: number): string {
  const days = Math.max(1, Math.ceil((toMs - fromMs) / 86_400_000))
  const q = new URLSearchParams()
  q.set('find[type]', 'sgv')
  q.set('count', String(days * 300)) // 288 five-minute readings a day, plus room for 1-minute sensors' extras
  q.set('find[date][$gte]', String(fromMs))
  q.set('find[date][$lte]', String(toMs))
  if (token.trim()) q.set('token', token.trim())
  return `${site}/api/v1/entries.json?${q.toString()}`
}

/** Minimal fetch shape both window.fetch and the Tauri HTTP plugin satisfy. */
export type Fetcher = (url: string, init: { method: 'GET'; headers: Record<string, string>; redirect: 'error' }) =>
  Promise<{ ok: boolean; status: number; text(): Promise<string> }>

export async function fetchNightscout(
  siteInput: string, token: string, days: number, fetcher: Fetcher, opts: ParseOptions = {}, now: number = Date.now(),
): Promise<ParseOutcome> {
  const site = checkSiteAddress(siteInput)
  if (site.ok === false) return { ok: false, message: (site as { message: string }).message }
  const url = entriesUrl(site.site, token, now - days * 86_400_000, now)
  let res
  try {
    res = await fetcher(url, { method: 'GET', headers: { Accept: 'application/json' }, redirect: 'error' })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    if (/scope|not allowed|forbidden by/i.test(msg)) {
      return { ok: false, message: "This version of the app isn't allowed to contact outside sites yet, so Nightscout can't be reached from here. Exporting a file and uploading it works." }
    }
    return { ok: false, message: "Couldn't reach that site. Check the address, and that the site is up." }
  }
  if (res.status === 401 || res.status === 403) return { ok: false, message: 'Your Nightscout site said no to that token. Check that it is a token with the "readable" role.' }
  if (!res.ok) return { ok: false, message: `Your Nightscout site answered with an error (${res.status}).` }
  let data: unknown
  try { data = JSON.parse(await res.text()) } catch { return { ok: false, message: "That site didn't answer like a Nightscout site." } }
  if (!Array.isArray(data)) return { ok: false, message: "That site didn't answer like a Nightscout site." }
  if (data.length === 0) return { ok: false, message: `Your Nightscout site has no readings for the last ${days} day${days === 1 ? '' : 's'}.` }
  return parseNightscoutEntries(data, opts)
}
