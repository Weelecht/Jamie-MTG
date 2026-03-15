import { rateLimitedFetch } from './rateLimiter.js';
import db from '../db/database.js';
import { SCRYFALL_CACHE_TTL } from '../../utils/constants.js';

const BASE_URL = 'https://api.scryfall.com';

const DEFAULT_HEADERS = {
  'User-Agent': 'Jamie-MTG/1.0',
  Accept: 'application/json',
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Perform a rate-limited GET against Scryfall and return parsed JSON.
 * Throws on non-2xx responses with a descriptive message.
 */
async function scryfallGet(path, params = {}) {
  const url = new URL(path, BASE_URL);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      url.searchParams.set(key, String(value));
    }
  });

  const response = await rateLimitedFetch(url.toString(), {
    headers: DEFAULT_HEADERS,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const detail = body.details || body.message || response.statusText;
    throw new Error(`Scryfall API error ${response.status}: ${detail}`);
  }

  return response.json();
}

/**
 * Map a raw Scryfall card object to the shape we store in IndexedDB.
 */
function toCardRecord(card) {
  return {
    scryfallId: card.id,
    oracleId: card.oracle_id ?? null,
    name: card.name,
    manaCost: card.mana_cost ?? null,
    cmc: card.cmc ?? 0,
    typeLine: card.type_line ?? '',
    oracleText: card.oracle_text ?? '',
    colors: card.colors ?? [],
    colorIdentity: card.color_identity ?? [],
    keywords: card.keywords ?? [],
    set: card.set ?? '',
    rarity: card.rarity ?? '',
    imageUris: card.image_uris ?? (card.card_faces?.[0]?.image_uris) ?? null,
    prices: card.prices ?? {},
    legalities: card.legalities ?? {},
    cachedAt: Date.now(),
  };
}

/**
 * Returns true when a cached record is still fresh.
 */
function isCacheFresh(record) {
  if (!record || !record.cachedAt) return false;
  return Date.now() - record.cachedAt < SCRYFALL_CACHE_TTL;
}

/**
 * Cache a single card record, upserting by scryfallId.
 */
async function cacheCard(record) {
  try {
    await db.cards.put(record);
  } catch {
    // Silently skip caching failures – the app still works without cache.
  }
}

/**
 * Cache an array of card records in bulk.
 */
async function cacheCards(records) {
  try {
    await db.cards.bulkPut(records);
  } catch {
    // Silently skip caching failures.
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Full-text search against Scryfall's `/cards/search` endpoint.
 *
 * @param {string} query - Scryfall search syntax (e.g. "c:red cmc:3").
 * @param {object} [opts]
 * @param {number} [opts.page=1]
 * @param {string} [opts.order='name']
 * @param {string} [opts.unique='cards']
 * @returns {Promise<{cards: object[], hasMore: boolean, totalCards: number}>}
 */
export async function searchCards(query, { page = 1, order = 'name', unique = 'cards' } = {}) {
  const data = await scryfallGet('/cards/search', { q: query, page, order, unique });

  const records = (data.data ?? []).map(toCardRecord);
  await cacheCards(records);

  return {
    cards: records,
    hasMore: data.has_more ?? false,
    totalCards: data.total_cards ?? records.length,
  };
}

/**
 * Look up a single card by exact or fuzzy name.
 *
 * @param {string} name - Card name.
 * @param {boolean} [fuzzy=false] - Use fuzzy matching.
 * @returns {Promise<object>} Card record.
 */
export async function getCardByName(name, fuzzy = false) {
  // Check cache first (exact name match).
  const cached = await db.cards.where('name').equalsIgnoreCase(name).first();
  if (isCacheFresh(cached)) return cached;

  const params = fuzzy ? { fuzzy: name } : { exact: name };
  const data = await scryfallGet('/cards/named', params);

  const record = toCardRecord(data);
  await cacheCard(record);
  return record;
}

/**
 * Fetch a single card by its Scryfall UUID.
 *
 * @param {string} scryfallId
 * @returns {Promise<object>} Card record.
 */
export async function getCardById(scryfallId) {
  const cached = await db.cards.get(scryfallId);
  if (isCacheFresh(cached)) return cached;

  const data = await scryfallGet(`/cards/${encodeURIComponent(scryfallId)}`);

  const record = toCardRecord(data);
  await cacheCard(record);
  return record;
}

/**
 * Autocomplete card names.
 *
 * The autocomplete endpoint is lightweight and not rate-limited by Scryfall,
 * so we call `fetch` directly instead of going through the token bucket.
 *
 * @param {string} query - Partial card name (minimum 2 characters).
 * @returns {Promise<string[]>} List of card name suggestions.
 */
export async function autocompleteCards(query) {
  if (!query || query.length < 2) return [];

  const url = new URL('/cards/autocomplete', BASE_URL);
  url.searchParams.set('q', query);

  const response = await fetch(url.toString(), { headers: DEFAULT_HEADERS });

  if (!response.ok) return [];

  const data = await response.json();
  return data.data ?? [];
}

/**
 * Fetch a random card from Scryfall.
 *
 * @returns {Promise<object>} Card record.
 */
export async function getRandomCard() {
  const data = await scryfallGet('/cards/random');
  const record = toCardRecord(data);
  await cacheCard(record);
  return record;
}

/**
 * Look up multiple cards by name in a single request using Scryfall's
 * /cards/collection endpoint. Accepts up to 75 names per request;
 * automatically batches larger lists.
 */
export async function getCardsByNames(names) {
  const BATCH_SIZE = 75;
  const allRecords = [];
  const notFound = [];

  for (let i = 0; i < names.length; i += BATCH_SIZE) {
    const batch = names.slice(i, i + BATCH_SIZE);
    const identifiers = batch.map((name) => ({ name }));

    const response = await rateLimitedFetch(`${BASE_URL}/cards/collection`, {
      method: 'POST',
      headers: { ...DEFAULT_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifiers }),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(`Scryfall collection API error ${response.status}: ${body.details || response.statusText}`);
    }

    const data = await response.json();
    const records = (data.data ?? []).map(toCardRecord);
    await cacheCards(records);
    allRecords.push(...records);

    if (data.not_found) {
      notFound.push(...data.not_found.map((nf) => nf.name || nf.id || 'unknown'));
    }
  }

  return { found: allRecords, notFound };
}

/**
 * Fetch all printings of a card by exact name.
 *
 * Uses Scryfall's search with `unique:prints` to get every set version.
 *
 * @param {string} name - Exact card name.
 * @returns {Promise<object[]>} Array of card records, one per printing.
 */
export async function getCardPrintings(name) {
  try {
    const data = await scryfallGet('/cards/search', {
      q: `!"${name}" unique:prints`,
      order: 'released',
      dir: 'desc',
    });

    const records = (data.data ?? []).map(toCardRecord);
    await cacheCards(records);
    return records;
  } catch {
    return [];
  }
}
