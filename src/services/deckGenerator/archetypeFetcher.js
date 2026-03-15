/**
 * Archetype fetcher -- pulls real meta decklists from Moxfield and Archidekt
 * to build a frequency-weighted reference decklist for each archetype.
 *
 * The key insight: instead of guessing which cards are good for a strategy,
 * we look at what real players actually play and how often.
 */

import db from '../db/database.js';
import { ARCHETYPE_CACHE_TTL } from '../../utils/constants.js';

// ---------------------------------------------------------------------------
// Lazy service imports (same pattern as useDeckStore)
// ---------------------------------------------------------------------------

let moxfieldService = null;
let archidektService = null;

async function getMoxfield() {
  if (!moxfieldService) {
    try {
      moxfieldService = await import('../api/moxfield.js');
    } catch {
      // Service not available
    }
  }
  return moxfieldService;
}

async function getArchidekt() {
  if (!archidektService) {
    try {
      archidektService = await import('../api/archidekt.js');
    } catch {
      // Service not available
    }
  }
  return archidektService;
}

// ---------------------------------------------------------------------------
// Frequency aggregation
// ---------------------------------------------------------------------------

/**
 * Aggregate card frequency across multiple decklists.
 *
 * @param {Array<object>} decks - Array of normalized deck objects, each with
 *   `mainboard` and optionally `sideboard` arrays.
 * @returns {Map<string, {name: string, count: number, totalQuantity: number, frequency: number}>}
 *   Card name (lowercase) -> frequency data. `count` = number of decks it
 *   appears in, `frequency` = count / total decks (0-1).
 */
function aggregateCardFrequency(decks) {
  const freq = new Map();
  const totalDecks = decks.length;

  for (const deck of decks) {
    const seen = new Set();
    const allCards = [...(deck.mainboard ?? []), ...(deck.sideboard ?? [])];

    for (const card of allCards) {
      const key = card.name.toLowerCase();

      if (!freq.has(key)) {
        freq.set(key, { name: card.name, count: 0, totalQuantity: 0, frequency: 0 });
      }

      const entry = freq.get(key);
      entry.totalQuantity += card.quantity ?? 1;

      if (!seen.has(key)) {
        seen.add(key);
        entry.count += 1;
      }
    }
  }

  // Calculate frequency ratio
  for (const entry of freq.values()) {
    entry.frequency = totalDecks > 0 ? entry.count / totalDecks : 0;
    entry.avgQuantity = entry.count > 0 ? Math.round(entry.totalQuantity / entry.count * 10) / 10 : 0;
  }

  return freq;
}

/**
 * Build a ranked reference decklist from frequency data.
 * Cards appearing in more decks are ranked higher.
 *
 * @param {Map} frequencyMap - From aggregateCardFrequency()
 * @returns {Array<{name: string, frequency: number, avgQuantity: number, count: number}>}
 */
function buildReferenceList(frequencyMap) {
  return Array.from(frequencyMap.values())
    .filter((e) => e.frequency >= 0.1) // Appear in at least 10% of decks
    .sort((a, b) => b.frequency - a.frequency || b.count - a.count);
}

// ---------------------------------------------------------------------------
// Cache management
// ---------------------------------------------------------------------------

/**
 * Check if we have a fresh cached reference for an archetype.
 */
async function getCachedReference(archetypeId) {
  try {
    const cached = await db.archetypeCache.get(archetypeId);
    if (!cached) return null;

    const age = Date.now() - cached.fetchedAt;
    if (age > ARCHETYPE_CACHE_TTL) return null;

    return cached;
  } catch {
    return null;
  }
}

/**
 * Save a reference decklist to the cache.
 */
async function cacheReference(archetypeId, format, referenceList, deckCount) {
  try {
    await db.archetypeCache.put({
      archetypeId,
      format,
      referenceList,
      deckCount,
      fetchedAt: Date.now(),
    });
  } catch {
    // Non-critical
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Fetch meta decklists for an archetype and return a frequency-weighted
 * reference decklist.
 *
 * Tries Moxfield first, then Archidekt. Results are cached in IndexedDB.
 *
 * @param {object} archetype - An archetype definition from archetypes.js
 * @param {object} [options]
 * @param {boolean} [options.forceRefresh=false] - Bypass cache
 * @param {function} [options.onProgress] - Progress callback
 * @returns {Promise<{referenceList: Array, deckCount: number, fromCache: boolean}>}
 */
export async function fetchArchetypeReference(archetype, { forceRefresh = false, onProgress } = {}) {
  // Check cache first
  if (!forceRefresh) {
    const cached = await getCachedReference(archetype.id);
    if (cached) {
      return {
        referenceList: cached.referenceList,
        deckCount: cached.deckCount,
        fromCache: true,
      };
    }
  }

  onProgress?.('Fetching meta decklists...');

  const allDecks = [];

  // Try Moxfield
  try {
    const svc = await getMoxfield();
    if (svc) {
      const fn = svc.getPopularDecks ?? svc.default?.getPopularDecks;
      if (fn) {
        onProgress?.('Fetching from Moxfield...');
        const result = await fn(archetype.format, 1);
        const decks = result?.decks ?? (Array.isArray(result) ? result : []);
        allDecks.push(...decks);
      }
    }
  } catch (err) {
    console.warn('[archetypeFetcher] Moxfield fetch failed:', err.message);
  }

  // Try Archidekt
  try {
    const svc = await getArchidekt();
    if (svc) {
      const fn = svc.getPopularDecks ?? svc.default?.getPopularDecks;
      if (fn) {
        onProgress?.('Fetching from Archidekt...');
        const result = await fn(archetype.format, 1);
        const decks = result?.decks ?? (Array.isArray(result) ? result : []);
        allDecks.push(...decks);
      }
    }
  } catch (err) {
    console.warn('[archetypeFetcher] Archidekt fetch failed:', err.message);
  }

  onProgress?.('Analyzing card frequency...');

  // Filter decks to those matching the archetype's colors (loosely)
  const archetypeColors = new Set(archetype.colors);
  const relevantDecks = allDecks.filter((deck) => {
    const deckColors = deck.colors ?? [];
    // Accept decks that share at least one color with the archetype
    return deckColors.length === 0 || deckColors.some((c) => archetypeColors.has(c));
  });

  const decksToAnalyze = relevantDecks.length > 0 ? relevantDecks : allDecks;
  const frequencyMap = aggregateCardFrequency(decksToAnalyze);
  const referenceList = buildReferenceList(frequencyMap);

  // Cache results
  await cacheReference(archetype.id, archetype.format, referenceList, decksToAnalyze.length);

  return {
    referenceList,
    deckCount: decksToAnalyze.length,
    fromCache: false,
  };
}

/**
 * Clear the archetype cache (all or a specific archetype).
 *
 * @param {string} [archetypeId] - If provided, clear only this archetype.
 */
export async function clearArchetypeCache(archetypeId) {
  try {
    if (archetypeId) {
      await db.archetypeCache.delete(archetypeId);
    } else {
      await db.archetypeCache.clear();
    }
  } catch {
    // Non-critical
  }
}

export default fetchArchetypeReference;
