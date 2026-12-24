/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren, Ace & Lumen (Gemini 4 Neon)
 *
 * Per-PIN preferences for opt-in weather & barometric pressure auto-fill (CHA-857).
 * OFF by default. Stored locally on this device only.
 */

import { getPref, setPref } from '@/lib/prefs'
import {
  DEFAULT_WEATHER_AUTOFILL_PREFS,
  type WeatherAutoFillPrefs,
} from './open-meteo'

export const WEATHER_AUTOFILL_PREF_KEY = 'chaos-weather-autofill-prefs'

export function loadWeatherAutoFillPrefs(): WeatherAutoFillPrefs {
  const raw = getPref(WEATHER_AUTOFILL_PREF_KEY)
  if (!raw) return { ...DEFAULT_WEATHER_AUTOFILL_PREFS }
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_WEATHER_AUTOFILL_PREFS }
    }
    return {
      enabled: Boolean(parsed.enabled),
      locationQuery: typeof parsed.locationQuery === 'string' ? parsed.locationQuery : '',
      resolvedLocation:
        parsed.resolvedLocation &&
        typeof parsed.resolvedLocation === 'object' &&
        typeof parsed.resolvedLocation.label === 'string' &&
        typeof parsed.resolvedLocation.latitude === 'number' &&
        typeof parsed.resolvedLocation.longitude === 'number'
          ? parsed.resolvedLocation
          : null,
      unit: parsed.unit === 'C' ? 'C' : 'F',
    }
  } catch {
    return { ...DEFAULT_WEATHER_AUTOFILL_PREFS }
  }
}

export function saveWeatherAutoFillPrefs(prefs: WeatherAutoFillPrefs): void {
  setPref(WEATHER_AUTOFILL_PREF_KEY, JSON.stringify(prefs))
}
