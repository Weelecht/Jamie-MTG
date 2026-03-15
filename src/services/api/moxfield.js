/**
 * Moxfield API service.
 *
 * All requests go through a local proxy to avoid CORS issues:
 *   /api/moxfield  ->  https://api2.moxfield.com
 *
 * Responses are normalised to our internal Deck model before
 * being stored in the Dexie `decks` table.
 */

import db from '../db/database.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Perform a GET and return JSON. Throws on non-2xx.
 */
async function moxfieldGet(path, params = {}) {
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
    throw new Error(`Moxfield API error ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Convert a Moxfield board object (mainboard / sideboard / commanders)
 * into our flat card-entry array: [{ name, quantity, scryfallId }].
 */
function transformBoard(board) {
  if (!board || typeof board !== 'object') return [];

  return Object.values(board).map((entry) => ({
    name: entry.card?.name ?? entry.name ?? 'Unknown',
    quantity: entry.quantity ?? 1,
    scryfallId: entry.card?.scryfall_id ?? entry.card?.id ?? null,
    oracleId: entry.card?.oracle_id ?? entry.card?.oracleId ?? null,
  }));
}

/**
 * Extract color identity from a Moxfield deck.
 * Moxfield exposes colors on the deck object or on the commander cards.
 */
function extractColors(raw) {
  if (Array.isArray(raw.colors) && raw.colors.length > 0) {
    return raw.colors;
  }

  // Fallback: derive from commander cards.
  const commanders = raw.commanders ?? raw.boards?.commanders ?? {};
  const colors = new Set();
  Object.values(commanders).forEach((entry) => {
    (entry.card?.color_identity ?? []).forEach((c) => colors.add(c));
  });
  return [...colors];
}

/**
 * Normalise a full Moxfield deck payload to our Deck model.
 */
function toDeckRecord(raw) {
  const boards = raw.boards ?? {};

  return {
    id: `moxfield-${raw.publicId ?? raw.id}`,
    source: 'moxfield',
    name: raw.name ?? 'Untitled Deck',
    format: (raw.format ?? '').toLowerCase(),
    colors: extractColors(raw),
    author: raw.createdByUser?.userName ?? raw.author ?? '',
    mainboard: transformBoard(boards.mainboard),
    sideboard: transformBoard(boards.sideboard),
    commander: transformBoard(boards.commanders),
    url: raw.publicUrl ?? `https://www.moxfield.com/decks/${raw.publicId ?? raw.id}`,
    fetchedAt: Date.now(),
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Fetch a page of popular decks from Moxfield, optionally filtered by format.
 *
 * @param {string} [format] - MTG format slug (e.g. "commander").
 * @param {number} [page=1]
 * @returns {Promise<{ decks: object[], hasMore: boolean }>}
 */
export async function getPopularDecks(format, page = 1) {
  const params = {
    pageNumber: page,
    pageSize: 20,
    sortType: 'views',
    sortDirection: 'Descending',
  };

  if (format) {
    params.fmt = format;
  }

  const data = await moxfieldGet('/api/moxfield/v2/decks/search', params);

  const rawDecks = data.data ?? data.results ?? [];
  const decks = rawDecks.map(toDeckRecord);

  // Persist to Dexie for offline access.
  try {
    await db.decks.bulkPut(decks);
  } catch {
    // Non-critical – continue even if caching fails.
  }

  return {
    decks,
    hasMore: (data.pageCount ?? 0) > page,
  };
}

/**
 * Fetch full details of a single Moxfield deck.
 *
 * @param {string} id - Moxfield public deck id.
 * @returns {Promise<object>} Normalised Deck record.
 */
export async function getDeckById(id) {
  const data = await moxfieldGet(`/api/moxfield/v3/decks/all/${encodeURIComponent(id)}`);

  const deck = toDeckRecord(data);

  try {
    await db.decks.put(deck);
  } catch {
    // Non-critical.
  }

  return deck;
}
