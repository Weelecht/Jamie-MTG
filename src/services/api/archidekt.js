/**
 * Archidekt API service.
 *
 * All requests go through a local proxy to avoid CORS issues:
 *   /api/archidekt  ->  https://archidekt.com
 *
 * Responses are normalised to our internal Deck model before
 * being stored in the Dexie `decks` table.
 */

import db from '../db/database.js';

// ---------------------------------------------------------------------------
// Format mapping – Archidekt uses numeric IDs for formats.
// ---------------------------------------------------------------------------

const FORMAT_IDS = {
  standard: 3,
  modern: 4,
  legacy: 5,
  vintage: 6,
  commander: 1,
  pauper: 11,
  pioneer: 14,
  historic: 17,
  alchemy: 21,
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Perform a GET against the Archidekt proxy and return JSON.
 */
async function archidektGet(path, params = {}) {
  const url = new URL(path, window.location.origin);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      url.searchParams.set(key, String(value));
    }
  });

  const response = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Archidekt API error ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Extract a flat list of card entries from an Archidekt card array.
 * Each entry in the array has { card, quantity, categories, ... }.
 */
function transformCards(cards, categoryFilter) {
  if (!Array.isArray(cards)) return [];

  return cards
    .filter((entry) => {
      if (!categoryFilter) return true;
      const cats = (entry.categories ?? []).map((c) => c.toLowerCase());
      return cats.some((c) => categoryFilter.some((f) => c.includes(f)));
    })
    .map((entry) => ({
      name: entry.card?.oracleCard?.name ?? entry.card?.name ?? 'Unknown',
      quantity: entry.quantity ?? 1,
      scryfallId: entry.card?.uid ?? null,
      oracleId: entry.card?.oracle_id ?? entry.card?.oracleCard?.id ?? null,
    }));
}

/**
 * Separate an Archidekt card list into mainboard, sideboard, and commander.
 */
function splitBoards(cards) {
  if (!Array.isArray(cards)) {
    return { mainboard: [], sideboard: [], commander: [] };
  }

  const commander = [];
  const sideboard = [];
  const mainboard = [];

  cards.forEach((entry) => {
    const cats = (entry.categories ?? []).map((c) => c.toLowerCase());

    const cardEntry = {
      name: entry.card?.oracleCard?.name ?? entry.card?.name ?? 'Unknown',
      quantity: entry.quantity ?? 1,
      scryfallId: entry.card?.uid ?? null,
      oracleId: entry.card?.oracle_id ?? entry.card?.oracleCard?.id ?? null,
    };

    if (cats.includes('commander') || cats.includes('commanders')) {
      commander.push(cardEntry);
    } else if (cats.includes('sideboard') || cats.includes('maybeboard')) {
      sideboard.push(cardEntry);
    } else {
      mainboard.push(cardEntry);
    }
  });

  return { mainboard, sideboard, commander };
}

/**
 * Derive color identity from the full card list (union of all commander
 * color identities, falling back to all cards).
 */
function extractColors(cards) {
  const commanders = (cards ?? []).filter((entry) => {
    const cats = (entry.categories ?? []).map((c) => c.toLowerCase());
    return cats.includes('commander') || cats.includes('commanders');
  });

  const source = commanders.length > 0 ? commanders : cards ?? [];
  const colors = new Set();

  source.forEach((entry) => {
    (entry.card?.oracleCard?.colorIdentity ?? entry.card?.colorIdentity ?? []).forEach((c) =>
      colors.add(c),
    );
  });

  return [...colors];
}

/**
 * Normalise an Archidekt deck payload to our Deck model.
 */
function toDeckRecord(raw) {
  const cards = raw.cards ?? [];
  const { mainboard, sideboard, commander } = splitBoards(cards);

  return {
    id: `archidekt-${raw.id}`,
    source: 'archidekt',
    name: raw.name ?? 'Untitled Deck',
    format: (raw.deckFormat?.name ?? '').toLowerCase(),
    colors: extractColors(cards),
    author: raw.owner?.username ?? raw.owner ?? '',
    mainboard,
    sideboard,
    commander,
    url: `https://archidekt.com/decks/${raw.id}`,
    fetchedAt: Date.now(),
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Fetch a page of popular decks from Archidekt, optionally filtered by format.
 *
 * @param {string} [format] - MTG format slug (e.g. "commander").
 * @param {number} [page=1]
 * @returns {Promise<{ decks: object[], hasMore: boolean }>}
 */
export async function getPopularDecks(format, page = 1) {
  const params = {
    page,
    pageSize: 20,
    orderBy: '-viewCount',
  };

  if (format && FORMAT_IDS[format]) {
    params.formats = FORMAT_IDS[format];
  }

  const data = await archidektGet('/api/archidekt/api/decks/cards/', params);

  const rawDecks = data.results ?? data.data ?? [];
  const decks = rawDecks.map(toDeckRecord);

  try {
    await db.decks.bulkPut(decks);
  } catch {
    // Non-critical.
  }

  return {
    decks,
    hasMore: data.next !== null && data.next !== undefined,
  };
}

/**
 * Fetch full details of a single Archidekt deck.
 *
 * @param {string|number} id - Archidekt deck id.
 * @returns {Promise<object>} Normalised Deck record.
 */
export async function getDeckById(id) {
  const data = await archidektGet(`/api/archidekt/api/decks/${encodeURIComponent(id)}/`);

  const deck = toDeckRecord(data);

  try {
    await db.decks.put(deck);
  } catch {
    // Non-critical.
  }

  return deck;
}
