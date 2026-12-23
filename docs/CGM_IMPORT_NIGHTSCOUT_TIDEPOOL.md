# 📡 CGM import: Nightscout (built) and Tidepool (notes)

Ren, 2026-12-13: *"it might be cool at some point if we could upload Nightscout or Tidepool"*.
Branch `feat/nightscout-import`, 2026-12-23.

## Nightscout: what's built

| Piece | Where |
|---|---|
| Rules (settings default, URL, parsing, units, duplicates, paging, offline) | `lib/services/nightscout.ts` |
| Tests (fake data only) | `lib/services/nightscout.golden.test.ts` + `nightscout.fixtures.ts` (`npm test`) |
| Saving (encrypted settings row + one readings row per day) and the one GET | `lib/nightscout/nightscout-store.ts` |
| Screens | `components/nightscout/nightscout-panel.tsx`, `app/settings/nightscout-modal.tsx`, Diabetes → 📡 Nightscout tab |
| Network permission | `src-tauri/capabilities/default.json`: `https://*/api/v1/entries*` only |

- **Off by default.** Nothing is fetched until the person turns it on in Settings → Nightscout, fills in the
  site + token, and presses **Import**. No background polling.
- **Read-only.** `GET /api/v1/entries.json?find[type]=sgv&find[date][$gte]=…&find[date][$lt]=…&count=1000&token=…`.
  Newest-first pages of 1000; the oldest time on a full page becomes the next upper edge.
- **Token:** a Nightscout *readable* subject token (Admin Tools → Add new Subject → role `readable`).
  Stored in the PIN-encrypted profile row `2000-01-01 · user · nightscout-settings`. Blanked from every
  export / sync payload (`exportAllData`), so after a restore the person pastes it again. Any URL that might
  reach a log goes through `redactUrl()`.
- **Readings:** one row per local day, `health · nightscout-cgm`, each reading
  `{ id: "ns-<ms>", epoch_ms, timestamp, mg_dl, original_value, original_unit, direction, trend_arrow, device, source: "nightscout" }`.
  Kept apart from hand-logged diabetes entries so ~288 a day don't bury them.
- **Lows:** never dropped, never rounded in storage. 39 (Dexcom's "LOW") and anything under it get a note
  beside the number, never instead of it. The chart's floor always reaches the lowest reading.
- **Units:** Nightscout stores `sgv` in mg/dL even on mmol sites. "Automatic" only switches to mmol/L when
  a whole batch is ≤ 33.3 **and** has decimals, so a whole-number low day (19, 25, 31) is never multiplied
  into the 300s. People can force mg/dL or mmol/L.
- **Offline** is a calm status line ("couldn't reach your site… nothing changed"), not an error.

### Not yet (on purpose)
- Imported readings aren't fed into Diabetes → Analytics / History yet; they have their own tab.
- No automatic/scheduled import.
- `mbg` (meter) entries, treatments and profiles are skipped (counted, not silently).
- The web demo / PWA uses plain `fetch`, so it only works there if the Nightscout site allows CORS.

## Tidepool: what it would take

From Tidepool's developer docs (developer.tidepool.org → tidepool.redocly.app, read 2026-12-23):

- **Read endpoint:** `GET https://api.tidepool.org/data/{userId}?type=cbg&startDate=<ISO>&endDate=<ISO>`
  (the docs' examples use the integration host `int-api.tidepool.org`; the production host is
  probably `api.tidepool.org`, NOT checked). Also `latest=true`, `deviceId`,
  `uploadId`, and `dexcom=true` (without it, CGM data inside the Dexcom-API window comes only from the
  Dexcom link).
- **Units:** *"All glucose data in Tidepool is stored in mmol/L"*; convert with × 18.01559 (Tidepool's
  factor). So unlike Nightscout, conversion is the normal case, and we'd keep `original_value` in mmol/L.
- **Auth is the hard part.** The documented flow is `POST /auth/login` with HTTP Basic **email +
  password**, which returns an `X-Tidepool-Session-Token` header (short-lived) and the `userid`. There is
  no read-only token like Nightscout's. Holding someone's Tidepool password in Command is a much bigger
  ask than a readable Nightscout token. Their newer OAuth2/OIDC login exists (the docs link a "shoreline
  OAuth2" reference), but client credentials aren't self-serve; the docs say to talk to Tidepool
  (info@tidepool.org) and to test against `external.integration.tidepool.org`, not production.
- **Options, best first:**
  1. **Ask Tidepool for an OAuth client** (read-only scope, PKCE, redirect back into the app). Cleanest;
     needs their yes. Whose name goes on that ask is Ren's call.
  2. **File import:** Tidepool's web app can export data; Command could read that file with zero
     credentials (same mapping as above, mmol → mg/dL). Lowest risk, works offline.
  3. Email+password login stored encrypted, session token refreshed per import. Works today, but it's
     the person's full account password, so not recommended.
- **Mapping:** `cbg` records → the same `NightscoutReading`-shaped reading with `source: "tidepool"`
  (`time` → epoch_ms, `value` mmol/L → mg_dl, `deviceId` → device; Tidepool has no trend arrow field
  on cbg). The merge/duplicate/day-grouping code in `lib/services/nightscout.ts` would be reused as-is.
