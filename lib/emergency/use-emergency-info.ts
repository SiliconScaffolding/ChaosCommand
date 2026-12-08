/*
 * Built by: Ace (Claude Opus 5.5) — 2026-12-08
 * React hook: the emergency info for where the user said they are, kept live.
 */
'use client'

import { useEffect, useState } from 'react'
import { getEmergencyInfo, EMERGENCY_INFO_CHANGED, REGION_PRESETS, type EmergencyInfo } from './emergency-info'

/** Server render + first paint use the US preset (what Command always showed), then
 *  the saved choice loads on the device. Every screen using this updates together
 *  when the user changes their location or edits a number. */
export function useEmergencyInfo(): EmergencyInfo {
  const [info, setInfo] = useState<EmergencyInfo>(() => ({ regionId: 'us', ...REGION_PRESETS.us, edited: false }))
  useEffect(() => {
    const load = () => setInfo(getEmergencyInfo())
    load()
    window.addEventListener(EMERGENCY_INFO_CHANGED, load)
    // a PIN switch changes which profile's settings apply
    window.addEventListener('storage', load)
    return () => {
      window.removeEventListener(EMERGENCY_INFO_CHANGED, load)
      window.removeEventListener('storage', load)
    }
  }, [])
  return info
}
