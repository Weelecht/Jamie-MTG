/**
 * Wizards Gatherer API service.
 *
 * Used as a fallback when Scryfall cannot find a card (e.g. very new sets,
 * promo printings, or alternate names). The Gatherer returns card metadata
 * including images from gatherer-static.wizards.com.
 *
 * Endpoint: POST https://gatherer.wizards.com/{set}/{lang}/{number}/{nameKebab}
 * Payload:  [itemsPerPage, language, nameKebab]
 * Response: React Server Components flight format — line prefixed with "1:"
 *           contains the JSON payload with { kind, items: [...] }.
 */

const PROXY_BASE = '/api/gatherer';

/**
 * Convert a card name to kebab-case for the Gatherer URL / payload.
 *   "Healer's Hawk"  ->  "healers-hawk"
 *   "Llanowar Elves"  ->  "llanowar-elves"
 *   "Trystan, Callous Cultivator // Trystan, Penitent Culler"
 *       ->  "trystan-callous-cultivator-trystan-penitent-culler"
 */
function toKebab(name) {
  return name
    .toLowerCase()
    .replace(/\/\//g, ' ')          // split card separator
    .replace(/['']/g, '')            // apostrophes
    .replace(/[^a-z0-9\s-]/g, '')   // strip punctuation
    .replace(/\s+/g, '-')           // spaces to hyphens
    .replace(/-+/g, '-')            // collapse multiple hyphens
    .replace(/^-|-$/g, '');          // trim leading/trailing
}

/**
 * Parse the Gatherer RSC flight response.
 * The response is multi-line; the JSON data sits on the line starting with "1:".
 */
function parseFlightResponse(text) {
  const lines = text.split('\n');
  for (const line of lines) {
    const match = line.match(/^\d+:(.*)/);
    if (match) {
      try {
        const json = JSON.parse(match[1]);
        if (json.kind === 'CardData' || json.items) {
          return json;
        }
      } catch {
        // not the data line, continue
      }
    }
  }
  return null;
}

/**
 * Transform a Gatherer card item to our internal card record shape.
 */
function toCardRecord(item) {
  const legalities = {};
  if (item.formatLegalities) {
    for (const fl of item.formatLegalities) {
      const fmt = fl.formatName?.toLowerCase();
      if (fmt) {
        legalities[fmt] = fl.legality?.toLowerCase() === 'legal' ? 'legal' : 'not_legal';
      }
    }
  }

  const colors = (item.colors || []).map((c) => c.colorCode);

  return {
    scryfallId: item.resourceId || item.id,
    oracleId: null, // Gatherer doesn't provide oracle IDs
    name: item.oracleName || item.instanceName,
    manaCost: item.oracleManaText
      ? `{${item.oracleManaText.split('').join('}{')}}`.replace(/\{\}/g, '')
      : null,
    cmc: item.convertedManaCost ?? 0,
    typeLine: item.oracleTypeLine || item.instanceTypeLine || '',
    oracleText: (item.oracleText || '')
      .replace(/<\/?i>/gi, '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>'),
    colors,
    colorIdentity: colors,
    keywords: [],
    set: (item.setCode || '').toLowerCase(),
    rarity: (item.rarityName || '').toLowerCase(),
    imageUris: {
      small: item.imageUrls?.small || item.imageUrls?.default || null,
      normal: item.imageUrls?.medium || item.imageUrls?.default || null,
      large: item.imageUrls?.medium || item.imageUrls?.default || null,
    },
    prices: {},
    legalities,
    power: item.oraclePower || null,
    toughness: item.oracleToughness || null,
    flavorText: item.flavorText || null,
    cachedAt: Date.now(),
    source: 'gatherer',
  };
}

/**
 * Look up a card by name via the Gatherer API.
 *
 * @param {string} cardName - The card name (will be kebab-cased).
 * @returns {Promise<object|null>} Card record or null if not found.
 */
export async function getCardFromGatherer(cardName) {
  const kebab = toKebab(cardName);
  if (!kebab) return null;

  // The URL path needs a set/lang/number/name structure.
  // The POST payload determines the actual search; path values are placeholders.
  const url = `${PROXY_BASE}/FDN/en-us/1/${kebab}`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Next-Action': 'f30da26fd4ef59d1dce5e2a3aa596b42a75e1d34',
      },
      body: JSON.stringify([10, 'en-us', kebab]),
    });

    if (!response.ok) return null;

    const text = await response.text();
    const data = parseFlightResponse(text);

    if (!data?.items?.length) return null;

    // Return the first (most recent) printing
    return toCardRecord(data.items[0]);
  } catch {
    return null;
  }
}

/**
 * Look up multiple cards by name, returning found and not-found lists.
 *
 * @param {string[]} names - Array of card names.
 * @returns {Promise<{found: object[], notFound: string[]}>}
 */
export async function getCardsFromGatherer(names) {
  const found = [];
  const notFound = [];

  // Process in parallel batches of 5 to avoid overwhelming the API
  const BATCH = 5;
  for (let i = 0; i < names.length; i += BATCH) {
    const batch = names.slice(i, i + BATCH);
    const results = await Promise.all(
      batch.map((name) => getCardFromGatherer(name).then((card) => ({ name, card }))),
    );
    for (const { name, card } of results) {
      if (card) {
        found.push(card);
      } else {
        notFound.push(name);
      }
    }
  }

  return { found, notFound };
}

export default { getCardFromGatherer, getCardsFromGatherer };
