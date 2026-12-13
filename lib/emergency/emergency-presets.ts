/*
 * Built by: Ace (Claude Opus 5.5) — 2026-12-08
 */

/**
 * 🌍 Emergency presets + types. PURE on purpose: no app imports, no path aliases,
 * so tracker constants (which the golden tests compile on their own) can use the
 * emergency helpers. Sources + provenance for every number: see the comments
 * below and the header of ./emergency-info.ts.
 */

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

/** What's stored: the region, plus ONLY the fields the user changed. */
export interface StoredEmergency {
  regionId: RegionId
  emergencyNumber?: string
  emergencyNote?: string
  lines?: HelpLine[]
}

/** Build the info to show from a stored choice: the preset with the user's edits on top.
 *  Nothing chosen → United States, which is what Command always showed. */
export function resolveEmergencyInfo(s: StoredEmergency | null): EmergencyInfo {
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
