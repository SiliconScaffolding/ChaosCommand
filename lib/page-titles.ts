/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * 📣 What each page is called, out loud.
 *
 * Every page used to share one title, so a screen reader had nothing to say when you
 * moved from one to another. Adding a page? Add its name here; page-titles.golden.test.ts
 * reminds you if you forget.
 */

export const PAGE_TITLES: Record<string, string> = {
  '/': 'Home',
  '/add': 'Add to Timeline',
  '/adrenal': 'Adrenal',
  '/anxiety-tracker': 'Anxiety & Panic',
  '/appointments': 'Appointments',
  '/autoimmune': 'Autoimmune',
  '/bathroom': 'Bathroom',
  '/body': 'Body',
  '/brain-fog': 'Brain Fog',
  '/cardiac': 'Heart',
  '/choice': 'Choice',
  '/coping-regulation': 'Coping & Regulation',
  '/crisis-support': 'Crisis Support',
  '/custom': 'Your Built Trackers',
  '/custom-tracker': 'Custom Tracker',
  '/customize': 'Customize',
  '/demographics': 'Demographics',
  '/diabetes': 'Diabetes',
  '/dysautonomia': 'Dysautonomia',
  '/endocrine': 'Endocrine',
  '/energy': 'Energy & Pacing',
  '/ent': 'Ear, Nose & Throat',
  '/food-allergens': 'Food Allergens',
  '/food-choice': 'Food Choice',
  '/forge': 'Forge',
  '/gaslight-garage': 'Gaslight Garage',
  '/genetics': 'Known Genetic Variants',
  '/gu': 'Urinary',
  '/head-pain': 'Head Pain',
  '/help': 'Help & Guide',
  '/hydration': 'Hydration',
  '/import': 'Import',
  '/joint': 'Joints',
  '/journal': 'Journal',
  '/lab-results': 'Lab Results',
  '/lines-tubes': 'Lines & Tubes',
  '/logout': 'Logout',
  '/maintain': 'Maintain',
  '/maintain/devices': 'Devices & Timers',
  '/maintain/devices/history': 'Device History',
  '/maintain/medications': "Today's Medications",
  '/maintain/medications/history': 'Medication History',
  '/manage': 'Manage',
  '/medications': 'Medications',
  '/mental-health': 'Mind & Mood',
  '/mind': 'Mind',
  '/movement': 'Movement',
  '/neuro': 'Neuro',
  '/onboarding': 'Getting Started',
  '/pain': 'Pain',
  '/patterns': 'Patterns',
  '/postpartum': 'Postpartum',
  '/providers': 'Healthcare Providers',
  '/pulse-oximetry': 'Pulse Oximetry',
  '/reproductive-health': 'Reproductive Health',
  '/respiratory': 'Breathing',
  '/routines': 'Routines',
  '/routines/run': 'Running a Routine',
  '/seizure': 'Seizures',
  '/self-care-tracker': 'Self-Care',
  '/sensory-tracker': 'Sensory',
  '/settings': 'Settings',
  '/skin': 'Skin',
  '/sleep': 'Sleep',
  '/substance': 'Substance Use',
  '/sync': 'Sync Devices',
  '/test-pins': 'Test PINs',
  '/theme-lab': 'Theme Lab',
  '/thyroid': 'Thyroid',
  '/timeline': 'Diagnoses & Timeline',
  '/upper-digestive': 'Upper Digestive',
  '/urine-dipstick': 'Urine Dipstick',
  '/vitals': 'Vitals',
  '/weather-environment': 'Weather & Environment',
  '/work-disability': 'Work & Disability',
}

export function pageTitle(pathname: string | null | undefined): string {
  const path = (pathname || '/').replace(/\/+$/, '') || '/'
  const name = PAGE_TITLES[path]
  return name ? `${name} - Chaos Command` : 'Chaos Command'
}
