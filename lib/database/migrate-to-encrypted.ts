/*
 * Copyright (c) 2025 Chaos Cascade
 * Created by: Ren & Ace (Claude 4.x)
 */

/**
 * ONE-TIME MIGRATION — legacy plaintext profile → hashed + encrypted profile.
 *
 * Before session-crypto, a profile's data lived in an IndexedDB named with the
 * RAW pin (`ChaosCommand_1234`) and stored plaintext `content`. This moves it to
 * the new namespace-hashed, at-rest-encrypted DB (`ChaosCommand_<sha256>`).
 *
 * It is ALSO the cleanup for CHA-838: until that fix, every login re-created an
 * empty database named with the raw PIN, so the PIN could be read off the
 * database list. This is the code that makes the PIN-named database go away for
 * people who already have one, without costing anyone a single row.
 *
 * WHAT HAPPENS TO A PIN-NAMED DATABASE, case by case:
 *   A. It is EMPTY (zero rows in every store)        -> it is removed. Nothing to lose.
 *   B. It has rows, the profile's real DB is empty   -> rows are copied across,
 *      counted, and only then is the old one removed. (The original migration.)
 *   C. It has rows AND the real DB already has rows  -> we do NOT merge and do NOT
 *      overwrite. The old rows are "parked": copied (encrypted) into a database
 *      named with the hashed id (`ChaosCommand_legacy_<hash>`), counted, and only
 *      then is the PIN-named one removed. The data the user sees does not change.
 *   D. Anything we don't recognise or can't verify   -> left exactly as it is.
 *
 * SAFETY CONTRACT (the whole reason this file is careful):
 *   1. Rows are only ever COPIED, then COUNTED, and the source is removed only
 *      after the counts match. A failed/partial copy leaves the source intact.
 *   2. Nothing is ever written over existing rows.
 *   3. No message or log line from this file contains the PIN or the old name.
 *
 * Requires the session key to already be derived (deriveSession(pin)) so writes
 * into the new DB get encrypted by the DBCore middleware.
 */

import Dexie from 'dexie';
import { getDB, ChaosCommandCenterDB, parkedLegacyNamespace } from './dexie-db';
import { namespaceForPin, hasSessionKey } from './session-crypto';

const TABLES = ['daily_data', 'user_tags', 'image_blobs', 'pattern_snapshots'] as const;

export interface MigrationResult {
  /** true only when legacy rows were moved into the profile's real database (case B). */
  migrated: boolean;
  /** Short machine-readable outcome. Never contains the PIN. */
  reason: string;
  counts?: Record<string, number>;
  /** true when legacy rows were parked instead of merged (case C). */
  parked?: boolean;
}

/**
 * Does a database with this name exist? Asks the browser's list when it has one,
 * and otherwise asks Dexie (which opens without creating). The old code gave up
 * when the list wasn't available, which meant "no legacy database" on engines
 * without `indexedDB.databases()`, so the legacy data was never looked at.
 */
async function databaseExists(name: string): Promise<boolean> {
  try {
    if (typeof indexedDB.databases === 'function') {
      const dbs = await indexedDB.databases();
      return dbs.some(d => d.name === name);
    }
  } catch { /* fall through to the Dexie probe */ }
  try {
    return await Dexie.exists(name);
  } catch {
    return false; // can't tell -> treat as absent (safe: no destructive action)
  }
}

/** Remove a database by name. Only ever called on a source we just verified. */
function deleteDatabase(name: string): Promise<void> {
  return new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase(name);
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();   // non-fatal: the rows are already safe elsewhere (or there were none)
    req.onblocked = () => resolve(); // a lingering handle; it goes once that closes
  });
}

/**
 * Bring a legacy PIN-named database for `rawPin` to rest, safely (cases A-D at
 * the top of this file). Idempotent: a no-op once the PIN-named database is gone.
 */
export async function migratePlaintextProfileIfNeeded(rawPin: string): Promise<MigrationResult> {
  if (typeof window === 'undefined') return { migrated: false, reason: 'ssr' };
  if (!hasSessionKey()) {
    // Refuse rather than write plaintext into the "encrypted" DB.
    return { migrated: false, reason: 'no-session-key' };
  }

  const ns = await namespaceForPin(rawPin);
  // The ONE place the old PIN-based name is spelled out: to find it and retire it.
  const oldName = `ChaosCommand_${rawPin}`;
  const newName = `ChaosCommand_${ns}`;
  if (oldName === newName) return { migrated: false, reason: 'names-identical' };

  if (!(await databaseExists(oldName))) return { migrated: false, reason: 'no-legacy-db' };

  // Open the legacy DB in DYNAMIC mode (no schema declared) so we read whatever
  // version/stores it actually has, as stored, with no encryption middleware.
  const oldDb = new Dexie(oldName);
  await oldDb.open();

  try {
    // Count EVERY store it has, not just the ones we expect.
    const legacyCounts: Record<string, number> = {};
    for (const t of oldDb.tables) legacyCounts[t.name] = await t.count();
    const legacyTotal = Object.values(legacyCounts).reduce((a, b) => a + b, 0);

    // ── Case A: empty. This is the stub the old login bug kept creating. ──────
    if (legacyTotal === 0) {
      oldDb.close();
      await deleteDatabase(oldName);
      return { migrated: false, reason: 'removed-empty-legacy-db' };
    }

    // ── Case D: rows in a store we don't know how to carry. Touch nothing. ────
    const known = new Set<string>(TABLES);
    if (Object.keys(legacyCounts).some(name => !known.has(name) && legacyCounts[name] > 0)) {
      return { migrated: false, reason: 'legacy-db-kept-unknown-stores' };
    }

    const src: Record<string, any[]> = {};
    for (const t of TABLES) {
      src[t] = t in legacyCounts ? await oldDb.table(t).toArray() : [];
    }
    const srcCounts: Record<string, number> = {};
    for (const t of TABLES) srcCounts[t] = src[t].length;

    const newDb = getDB(ns);
    await newDb.open();
    const newIsEmpty =
      (await newDb.daily_data.count()) === 0 &&
      (await newDb.image_blobs.count()) === 0 &&
      (await newDb.pattern_snapshots.count()) === 0;

    if (newIsEmpty) {
      // ── Case B: move the rows into the profile's real (encrypted) database. ──
      // ids preserved for the three empty tables, so image_blobs<->daily_data links
      // stay intact. The DBCore middleware encrypts `content`/`snapshot_json` on
      // write; everything else passes through unchanged.
      //
      // Tags are matched by NAME: the real DB may already hold the two built-in
      // tags (made on an earlier login), and re-adding them under the same ids
      // used to make the whole copy fail. A tag that is already there is left
      // alone; a tag that isn't is added.
      const existingTags = await newDb.user_tags.toArray();
      const haveTagNames = new Set(existingTags.map(t => t.tag_name));
      const tagsToAdd = (src.user_tags as any[])
        .filter(t => !haveTagNames.has(t.tag_name))
        .map(t => {
          if (existingTags.length === 0) return t; // empty table: keep ids as they were
          const { id: _oldId, ...rest } = t;       // otherwise let the DB hand out a free id
          return rest;
        });

      await newDb.transaction('rw', newDb.daily_data, newDb.user_tags, newDb.image_blobs, newDb.pattern_snapshots, async () => {
        if (src.daily_data.length) await newDb.daily_data.bulkAdd(src.daily_data as any);
        if (tagsToAdd.length) await newDb.user_tags.bulkAdd(tagsToAdd as any);
        if (src.image_blobs.length) await newDb.image_blobs.bulkAdd(src.image_blobs as any);
        if (src.pattern_snapshots.length) await newDb.pattern_snapshots.bulkAdd(src.pattern_snapshots as any);
      });

      // VERIFY before we touch the original.
      const destCounts: Record<string, number> = {
        daily_data: await newDb.daily_data.count(),
        user_tags: await newDb.user_tags.count(),
        image_blobs: await newDb.image_blobs.count(),
        pattern_snapshots: await newDb.pattern_snapshots.count(),
      };
      const mismatch = (['daily_data', 'image_blobs', 'pattern_snapshots'] as const)
        .find(t => destCounts[t] !== srcCounts[t]);
      const nowTagNames = new Set((await newDb.user_tags.toArray()).map(t => t.tag_name));
      const missingTag = (src.user_tags as any[]).some(t => !nowTagNames.has(t.tag_name));
      if (mismatch || missingTag) {
        // Leave BOTH DBs intact. Nothing lost; a human can inspect.
        throw new Error(
          `Migration verification FAILED for ${mismatch ?? 'user_tags'}. ` +
          'The old database was NOT removed.'
        );
      }

      // Verified — safe to remove the legacy database.
      oldDb.close();
      await deleteDatabase(oldName);
      return { migrated: true, reason: 'ok', counts: destCounts };
    }

    // ── Case C: both hold rows. Park the legacy rows; never merge, never overwrite. ──
    // A direct instance (not getDB) so the app's "current database" doesn't move.
    const parked = new ChaosCommandCenterDB(parkedLegacyNamespace(ns));
    await parked.open();
    try {
      let alreadyParked = 0;
      for (const t of TABLES) alreadyParked += await parked.table(t).count();
      if (alreadyParked > 0) {
        // Something is parked from before. Don't write over it; leave the source too.
        return { migrated: false, reason: 'legacy-db-kept-park-occupied' };
      }

      // One transaction: if any part fails, the park stays empty and the source stays put.
      await parked.transaction('rw', parked.daily_data, parked.user_tags, parked.image_blobs, parked.pattern_snapshots, async () => {
        if (src.daily_data.length) await parked.daily_data.bulkAdd(src.daily_data as any);
        if (src.user_tags.length) await parked.user_tags.bulkAdd(src.user_tags as any);
        if (src.image_blobs.length) await parked.image_blobs.bulkAdd(src.image_blobs as any);
        if (src.pattern_snapshots.length) await parked.pattern_snapshots.bulkAdd(src.pattern_snapshots as any);
      });

      const parkedCounts: Record<string, number> = {};
      for (const t of TABLES) parkedCounts[t] = await parked.table(t).count();
      const mismatch = TABLES.find(t => parkedCounts[t] !== srcCounts[t]);
      if (mismatch) {
        throw new Error(
          `Parking verification FAILED for ${mismatch}. The old database was NOT removed.`
        );
      }

      oldDb.close();
      await deleteDatabase(oldName);
      return { migrated: false, parked: true, reason: 'parked-legacy-db', counts: parkedCounts };
    } finally {
      parked.close();
    }
  } finally {
    if (oldDb.isOpen()) oldDb.close();
  }
}
