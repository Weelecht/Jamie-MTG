/**
 * Deck matching logic.
 *
 * Compares cards in a deck against the user's collection to determine
 * which cards are owned, which are missing, and the overall completion
 * percentage.
 *
 * Matching is done by oracleId so that different printings of the same
 * card (e.g., Lightning Bolt from Alpha vs. M10) count as the same card.
 */

/**
 * Match a deck against the user's collection.
 *
 * @param {{ mainboard: Array<{name: string, quantity: number, oracleId?: string, price?: number, prices?: object}>,
 *           sideboard?: Array<{name: string, quantity: number, oracleId?: string, price?: number, prices?: object}> }} deck
 *   The deck to match. Each card entry needs at least `name`, `quantity`,
 *   and ideally `oracleId`.
 *
 * @param {Map<string, number>} collectionByOracleId
 *   Map of oracleId -> total quantity owned across all printings,
 *   as returned by `useCollectionStore.getCollectionByOracleId()`.
 *
 * @returns {{
 *   ownedCount: number,
 *   totalCount: number,
 *   percentage: number,
 *   missingCards: Array<{name: string, quantity: number, quantityOwned: number, quantityNeeded: number, oracleId: string|null, price: number, prices: object}>,
 *   ownedCards: Array<{name: string, quantity: number, quantityOwned: number, oracleId: string|null}>,
 * }}
 */
export function matchDeckToCollection(deck, collectionByOracleId, collectionByName = new Map()) {
  const mainboard = deck.mainboard ?? [];
  const sideboard = deck.sideboard ?? [];
  const allCards = [...mainboard, ...sideboard];

  if (allCards.length === 0) {
    return {
      ownedCount: 0,
      totalCount: 0,
      percentage: 0,
      missingCards: [],
      ownedCards: [],
    };
  }

  // Aggregate deck cards by oracleId (or by name as fallback), since
  // a card can appear in both mainboard and sideboard.
  const deckMap = new Map();

  for (const card of allCards) {
    const key = card.oracleId || `name::${card.name.toLowerCase()}`;
    const existing = deckMap.get(key);

    if (existing) {
      existing.quantity += card.quantity;
    } else {
      deckMap.set(key, {
        name: card.name,
        quantity: card.quantity,
        oracleId: card.oracleId ?? null,
        price: parseFloat(card.price ?? card.prices?.usd ?? 0) || 0,
        prices: card.prices ?? {},
      });
    }
  }

  let ownedCount = 0;
  let totalCount = 0;
  const missingCards = [];
  const ownedCards = [];

  for (const [key, card] of deckMap) {
    totalCount += card.quantity;

    // Look up how many copies the user owns.
    let collectionQty = 0;

    if (card.oracleId) {
      collectionQty = collectionByOracleId.get(card.oracleId) ?? 0;
    } else {
      // Fallback: try matching by name across the name-based collection map.
      collectionQty = collectionByName.get(card.name.toLowerCase()) ?? 0;
    }

    const owned = Math.min(collectionQty, card.quantity);
    const needed = card.quantity - owned;

    ownedCount += owned;

    if (needed > 0) {
      missingCards.push({
        name: card.name,
        quantity: card.quantity,
        quantityOwned: owned,
        quantityNeeded: needed,
        oracleId: card.oracleId,
        price: card.price,
        prices: card.prices,
      });
    }

    if (owned > 0) {
      ownedCards.push({
        name: card.name,
        quantity: card.quantity,
        quantityOwned: owned,
        oracleId: card.oracleId,
      });
    }
  }

  const percentage =
    totalCount > 0 ? Math.round((ownedCount / totalCount) * 10000) / 100 : 0;

  return {
    ownedCount,
    totalCount,
    percentage,
    missingCards,
    ownedCards,
  };
}

/**
 * Match multiple decks against the collection and return results for each.
 *
 * @param {Array<object>} decks - Array of deck objects.
 * @param {Map<string, number>} collectionByOracleId
 * @returns {Array<{deck: object, match: object}>}
 */
export function matchMultipleDecks(decks, collectionByOracleId, collectionByName = new Map()) {
  return decks.map((deck) => ({
    deck,
    match: matchDeckToCollection(deck, collectionByOracleId, collectionByName),
  }));
}

export default matchDeckToCollection;
