/*
 * Built by: Ace (Claude Opus 5.5) — 2026-12-08
 */

/**
 * 🗣️ THE ONE PLACE warning text gets its emergency number and crisis line from.
 *
 * Every red-flag banner, severity label, "call …" button and crisis note in the app
 * used to say "911" and "988" in its own words. Now they ask here, and here asks
 * the user's emergency settings (lib/emergency/emergency-info.ts: the location they
 * picked, with their own edits on top). Change your location once and every screen
 * says the right number.
 *
 * Each function takes the info as an optional last argument. React components pass
 * the one from useEmergencyInfo() (so they re-render when it changes); plain
 * functions (the red-flag builders in each tracker's constants) use the current
 * saved value.
 *
 * ⚠️ Facts that are only true of the US 988 Lifeline ("they won't automatically send
 *    police", "chat at 988lifeline.org") are only said when the user's crisis line
 *    IS the US 988. We never tell a Samaritans caller something about 988.
 */

// Pure imports only (no app modules, no '@/' aliases): tracker constants that the
// golden tests compile alone import this file.
import { getCurrentEmergencyInfo } from './emergency-current'
import type { EmergencyInfo, HelpLine } from './emergency-presets'

const cur = (info?: EmergencyInfo) => info ?? getCurrentEmergencyInfo()

/** The number for police / ambulance / fire where the user is: "911", "999", "112", "000"… */
export function emergencyNumber(info?: EmergencyInfo): string {
  return cur(info).emergencyNumber
}

/** The user's main crisis line: the first line with a number to call or text. */
export function crisisLine(info?: EmergencyInfo): HelpLine | undefined {
  return cur(info).lines.find(l => !!(l.call || l.text))
}

/** True when the main crisis line is the US 988 Lifeline (so 988-only facts are true). */
export function isUS988(info?: EmergencyInfo): boolean {
  const i = cur(info)
  return i.regionId === 'us' && crisisLine(i)?.call === '988'
}

/** Short name for the crisis line: "988", "Samaritans", "9-8-8", or "a crisis line". */
export function crisisLineShort(info?: EmergencyInfo): string {
  const l = crisisLine(info)
  if (!l) return 'a crisis line'
  if (l.call && /^\d{3}$/.test(l.call.replace(/\D/g, ''))) return l.call // 988 / 9-8-8 style
  return l.name || l.call || l.text || 'a crisis line'
}

/** How to reach the crisis line, as words: "988 (call or text)", "Samaritans on 116 123",
 *  "text HOME to 741741", or "a crisis line near you (findahelpline.com)". */
export function reachCrisisLine(info?: EmergencyInfo): string {
  const l = crisisLine(info)
  if (!l) return 'a crisis line near you (findahelpline.com)'
  if (l.call && l.text && l.call.replace(/\D/g, '') === l.text.replace(/\D/g, '') && !l.textKeyword) return `${l.call} (call or text)`
  if (l.call) return `${l.name} on ${l.call}`
  if (l.text) return l.textKeyword ? `text ${l.textKeyword} to ${l.text}` : `text ${l.text}`
  return 'a crisis line near you (findahelpline.com)'
}

/** A text-message option if the user has one, as words: "text HOME to 741741". */
export function crisisTextOption(info?: EmergencyInfo): string | undefined {
  const withText = cur(info).lines.filter(l => !!l.text)
  // Prefer a line that is text-first (has a keyword), e.g. Crisis Text Line / Kids Help Phone.
  const l = withText.find(x => x.textKeyword) ?? withText[0]
  if (!l?.text) return undefined
  return `${l.textKeyword ? `text ${l.textKeyword} to ${l.text}` : `text ${l.text}`} (${l.name})`
}

/** " or chat at 988lifeline.org" — only when that's true for this user. */
export function crisisChatNote(info?: EmergencyInfo): string {
  return isUS988(info) ? ' or chat at 988lifeline.org' : ''
}

/** "They will NOT automatically dispatch police…" is a 988 fact; elsewhere say nothing. */
export function crisisPoliceNote(info?: EmergencyInfo): string {
  return isUS988(info) ? ' They will NOT automatically dispatch police; you control what happens.' : ''
}

/**
 * For text that comes from somewhere we don't control (older saved entries, a
 * criteria list another screen passes in): swap a written "911" for the user's
 * emergency number and a written "988" for their crisis line. Whole tokens only;
 * nothing changes for a US user.
 */
export function localiseEmergencyText(text: string, info?: EmergencyInfo): string {
  if (!text) return text
  const i = cur(info)
  let out = text
  if (i.emergencyNumber !== '911') out = out.replace(/\b911\b/g, i.emergencyNumber)
  if (!isUS988(i)) out = out.replace(/\b988\b/g, crisisLineShort(i))
  return out
}
