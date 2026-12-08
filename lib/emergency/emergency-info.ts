/*
 * Built by: Ace (Claude Opus 5.5)
 * Date: 2026-12-08
 *
 * Co-invented by Ren (vision) and Ace (implementation)
 * This wasn't built with compliance. It was built with defiance.
 */

/**
 * 🆘🌍 EMERGENCY INFO BY LOCATION — which number do I call, where I actually am?
 *
 * Ren, 2026-12-08: a location picker that fills in the right emergency number and
 * crisis lines, AND every number editable by the user for their own place. Their
 * edits win over the preset, always.
 *
 * 📴 Works offline on purpose. Command is local-first: these presets ship inside
 *    the app, the picker is just a picker, and nothing here ever looks up or
 *    guesses your location over the network. You tell it; it believes you.
 *
 * ✅ Provenance: the non-US numbers were checked on 2026-12-08 by the Clarify arm
 *    against the official site named next to each (chaos-catch-up commit ffbbcee).
 *    The US lines are the ones Command already shipped (988 + Crisis Text Line).
 *    Canada's 911 came with the same verified list. Do NOT add a country from
 *    memory: curl its official page, and put the source + date next to it.
 *
 * 💾 The chosen region + the user's edits live in this profile's settings (getPref,
 *    per-PIN), on this device only.
 */

import { getPref, setPref } from '@/lib/prefs'

/** One way to reach someone: a number to call, a number to text, or both. */
export interface HelpLine {
  id: string
  name: string
  /** what it's for, in plain words ("Suicide & crisis, any age") */
  note?: string
  /** number to dial, as shown ("988", "116 123", "1-800-668-6868") */
  call?: string
  /** number to text */
  text?: string
  /** word to send, if the line wants one ("HOME", "CONNECT") */
  textKeyword?: string
  /** a website, for lines that are a directory rather than a number */
  website?: string
}

export interface EmergencyInfo {
  regionId: RegionId
  /** label shown to the user, e.g. "United States" */
  regionName: string
  /** the number for police / ambulance / fire, e.g. "911" */
  emergencyNumber: string
  /** any extra words about it, e.g. "112 also works" */
  emergencyNote?: string
  /** crisis / support lines, in the order shown */
  lines: HelpLine[]
  /** true once the user has changed anything (so we can offer "reset to preset") */
  edited: boolean
}

export type RegionId = 'us' | 'ca' | 'uk' | 'ie' | 'eu' | 'au' | 'other'

const FIND_A_HELPLINE: HelpLine = {
  // findahelpline.com — named as the "anywhere else" finder in the Clarify review (ffbbcee).
  id: 'findahelpline',
  name: 'Find A Helpline (findahelpline.com)',
  website: 'https://findahelpline.com',
  note: 'Free helplines, country by country. Look yours up and add it here so it works offline.',
}

/** The presets. Sources + check date next to each number. */
export const REGION_PRESETS: Record<RegionId, Omit<EmergencyInfo, 'edited' | 'regionId'>> = {
  us: {
    regionName: 'United States',
    emergencyNumber: '911',
    lines: [
      // 988lifeline.org: call or text 988. (Same numbers Command has always shipped.)
      { id: 'us-988', name: '988 Suicide & Crisis Lifeline', note: 'Call or text, free, 24/7', call: '988', text: '988' },
      // crisistextline.org: text HOME to 741741.
      { id: 'us-ctl', name: 'Crisis Text Line', note: 'Text, free, 24/7', text: '741741', textKeyword: 'HOME' },
    ],
  },
  ca: {
    regionName: 'Canada',
    // 911 is Canada's emergency number (as in the US).
    emergencyNumber: '911',
    lines: [
      // 988.ca, checked 2026-12-08: call or text 9-8-8.
      { id: 'ca-988', name: '9-8-8 Suicide Crisis Helpline', note: 'Call or text, free, 24/7', call: '988', text: '988' },
      // kidshelpphone.ca, checked 2026-12-08: text CONNECT to 686868, or call 1-800-668-6868.
      { id: 'ca-khp', name: 'Kids Help Phone', note: 'Kids, teens and young adults', call: '1-800-668-6868', text: '686868', textKeyword: 'CONNECT' },
    ],
  },
  uk: {
    regionName: 'United Kingdom',
    // gov.uk, checked 2026-12-08: 999 for emergencies; 112 also works.
    emergencyNumber: '999',
    emergencyNote: '112 also works',
    lines: [
      // samaritans.org, checked 2026-12-08: 116 123, free, any time (UK and Ireland).
      { id: 'samaritans', name: 'Samaritans', note: 'Free, any time, UK and Ireland', call: '116 123' },
      // childline.org.uk, checked 2026-12-08: 0800 1111.
      { id: 'childline', name: 'Childline', note: 'Children and young people in the UK', call: '0800 1111' },
    ],
  },
  ie: {
    regionName: 'Ireland',
    // The EU's 112 page, checked 2026-12-08: 112 works across the EU, Ireland included.
    emergencyNumber: '112',
    lines: [
      // samaritans.org, checked 2026-12-08: 116 123 covers the UK AND Ireland.
      { id: 'samaritans', name: 'Samaritans', note: 'Free, any time, UK and Ireland', call: '116 123' },
      FIND_A_HELPLINE,
    ],
  },
  eu: {
    regionName: 'European Union (elsewhere)',
    // The EU's 112 page, checked 2026-12-08: 112 works in every EU country.
    emergencyNumber: '112',
    lines: [FIND_A_HELPLINE],
  },
  au: {
    regionName: 'Australia',
    // healthdirect.gov.au, checked 2026-12-08: 000 for emergencies.
    emergencyNumber: '000',
    lines: [FIND_A_HELPLINE],
  },
  other: {
    regionName: 'Somewhere else',
    // The verified list's fallback for everyone else: "112 or your local emergency
    // number, plus findahelpline.com". The note tells them to edit it to their own.
    emergencyNumber: '112',
    emergencyNote: 'or your local emergency number. Edit this to the number where you are.',
    lines: [FIND_A_HELPLINE],
  },
}

export const REGION_ORDER: RegionId[] = ['us', 'ca', 'uk', 'ie', 'eu', 'au', 'other']

// ─────────────────────────────────────────────────────────────────────────────
// 💾 Saved choice + edits
// ─────────────────────────────────────────────────────────────────────────────

const PREF_KEY = 'chaos-emergency-info'
/** fired on window whenever the saved info changes, so every screen updates at once */
export const EMERGENCY_INFO_CHANGED = 'chaos-emergency-info-changed'

/** What's stored: the region, plus ONLY the fields the user changed. */
interface Stored {
  regionId: RegionId
  emergencyNumber?: string
  emergencyNote?: string
  lines?: HelpLine[]
}

function readStored(): Stored | null {
  try {
    const raw = getPref(PREF_KEY)
    if (!raw) return null
    const s = JSON.parse(raw)
    if (s && typeof s === 'object' && s.regionId in REGION_PRESETS) return s as Stored
  } catch { /* corrupt → fall back to the default */ }
  return null
}

function writeStored(s: Stored) {
  setPref(PREF_KEY, JSON.stringify(s))
  try { window.dispatchEvent(new Event(EMERGENCY_INFO_CHANGED)) } catch { /* SSR */ }
}

/** The info to show right now: preset for the chosen region, with the user's edits on top.
 *  Nothing chosen yet → United States, which is what Command always showed. */
export function getEmergencyInfo(): EmergencyInfo {
  const s = readStored()
  const regionId: RegionId = s?.regionId ?? 'us'
  const p = REGION_PRESETS[regionId]
  const edited = !!s && (s.emergencyNumber !== undefined || s.emergencyNote !== undefined || s.lines !== undefined)
  return {
    regionId,
    regionName: p.regionName,
    emergencyNumber: (s?.emergencyNumber ?? p.emergencyNumber).trim() || p.emergencyNumber,
    emergencyNote: s?.emergencyNote ?? p.emergencyNote,
    lines: s?.lines ?? p.lines,
    edited,
  }
}

/** Has the user ever picked a region? (Used to gently invite them to.) */
export function hasChosenRegion(): boolean {
  return readStored() !== null
}

/** Pick a region. Switching region starts from that region's preset (edits for the
 *  old place wouldn't make sense in the new one). */
export function chooseRegion(regionId: RegionId) {
  writeStored({ regionId })
}

/** Save the user's own numbers. Their edits win over the preset. */
export function saveEmergencyEdits(edits: { emergencyNumber?: string; emergencyNote?: string; lines?: HelpLine[] }) {
  const cur = readStored() ?? { regionId: 'us' as RegionId }
  writeStored({ ...cur, ...edits })
}

/** Throw away the edits, keep the region. */
export function resetToPreset() {
  const cur = readStored()
  writeStored({ regionId: cur?.regionId ?? 'us' })
}

/** The first line you can CALL, for one-tap "call a crisis line" buttons. */
export function firstCallLine(info: EmergencyInfo): HelpLine | undefined {
  return info.lines.find(l => !!l.call)
}

/** Replace a written "911" in shared US-worded warning text with the user's number.
 *  Only whole "911" tokens; nothing happens when the user's number IS 911. */
export function localiseEmergencyText(text: string, emergencyNumber: string): string {
  if (!text || !emergencyNumber || emergencyNumber === '911') return text
  return text.replace(/\b911\b/g, emergencyNumber)
}
