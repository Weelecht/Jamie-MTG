/**
 * Purchase suggestion logic.
 *
 * Helps users decide which missing cards to buy by ranking them based on
 * cross-deck reuse value and price, and generates shopping links for
 * popular retailers.
 */

// ---------------------------------------------------------------------------
// Shopping URL generators
// ---------------------------------------------------------------------------

const TCGPLAYER_SEARCH_URL = 'https://www.tcgplayer.com/search/magic/product';
const CARDKINGDOM_SEARCH_URL = 'https://www.cardkingdom.com/catalog/search';

/**
 * Generate a TCGPlayer search URL for a card name.
 *
 * @param {string} name
 * @returns {string}
 */
function tcgPlayerUrl(name) {
  const params = new URLSearchParams({
    q: name,
    productLineName: 'magic',
    view: 'grid',
  });
  return `${TCGPLAYER_SEARCH_URL}?${params.toString()}`;
}

/**
 * Generate a Card Kingdom search URL for a card name.
 *
 * @param {string} name
 * @returns {string}
 */
function cardKingdomUrl(name) {
  const params = new URLSearchParams({
    search: 'header',
    filter: name,
  });
  return `${CARDKINGDOM_SEARCH_URL}?${params.toString()}`;
}

// ---------------------------------------------------------------------------
// Cross-deck reuse analysis
// ---------------------------------------------------------------------------

/**
 * Count how many decks each card appears in.
 *
 * @param {Array<object>} decks - Array of deck objects with mainboard/sideboard arrays.
 * @returns {Map<string, number>} Card name (lowercase) -> number of decks it appears in.
 */
function computeCrossDeckCounts(decks) {
  const counts = new Map();

  for (const deck of decks) {
    const seen = new Set();
    const allCards = [...(deck.mainboard ?? []), ...(deck.sideboard ?? [])];

    for (const card of allCards) {
      const key = card.name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
  }

  return counts;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Generate a prioritized purchase list from missing cards.
 *
 * Cards are sorted by:
 *   1. Cross-deck reuse value (cards appearing in more decks rank higher)
 *   2. Price ascending (cheaper cards first for budget-friendly ordering)
 *
 * @param {Array<{name: string, quantityNeeded: number, price: number}>} missingCards
 *   List of missing cards (typically from deckMatcher).
 *
 * @param {Array<object>} [allDecks=[]]
 *   All decks the user is interested in, used to calculate cross-deck reuse.
 *
 * @returns {Array<{
 *   name: string,
 *   quantityNeeded: number,
 *   price: number,
 *   totalPrice: number,
 *   deckCount: number,
 *   priority: number,
 *   links: { tcgPlayer: string, cardKingdom: string },
 * }>}
 */
export function generatePurchaseList(missingCards, allDecks = []) {
  const crossDeckCounts = computeCrossDeckCounts(allDecks);

  const enriched = missingCards.map((card) => {
    const deckCount = crossDeckCounts.get(card.name.toLowerCase()) ?? 1;
    const price = card.price ?? 0;
    const totalPrice = Math.round(price * card.quantityNeeded * 100) / 100;

    // Priority score: higher is more important to buy.
    // Cross-deck reuse is weighted heavily; within the same reuse tier,
    // cheaper cards rank first (inverse of price).
    const priority = deckCount * 1000 + (price > 0 ? 1 / price : 0);

    return {
      name: card.name,
      quantityNeeded: card.quantityNeeded,
      price,
      totalPrice,
      deckCount,
      priority,
      links: {
        tcgPlayer: tcgPlayerUrl(card.name),
        cardKingdom: cardKingdomUrl(card.name),
      },
    };
  });

  // Sort by priority descending (highest value first).
  enriched.sort((a, b) => b.priority - a.priority);

  return enriched;
}

/**
 * Estimate the total cost to acquire all missing cards.
 *
 * @param {Array<{quantityNeeded: number, price: number}>} missingCards
 * @returns {number} Total estimated cost in USD.
 */
export function estimateTotalCost(missingCards) {
  const total = missingCards.reduce((sum, card) => {
    const price = card.price ?? 0;
    const qty = card.quantityNeeded ?? card.quantity ?? 1;
    return sum + price * qty;
  }, 0);

  return Math.round(total * 100) / 100;
}

/**
 * Generate shopping links for a list of cards.
 *
 * @param {Array<{name: string, quantityNeeded?: number}>} cards
 * @returns {Array<{name: string, quantityNeeded: number, tcgPlayer: string, cardKingdom: string}>}
 */
export function generateShoppingLinks(cards) {
  return cards.map((card) => ({
    name: card.name,
    quantityNeeded: card.quantityNeeded ?? card.quantity ?? 1,
    tcgPlayer: tcgPlayerUrl(card.name),
    cardKingdom: cardKingdomUrl(card.name),
  }));
}

/**
 * Group missing cards by price tier for budget planning.
 *
 * @param {Array<{name: string, price: number, quantityNeeded: number}>} missingCards
 * @returns {{
 *   budget: Array<object>,
 *   mid: Array<object>,
 *   premium: Array<object>,
 *   totals: { budget: number, mid: number, premium: number, overall: number },
 * }}
 */
export function groupByPriceTier(missingCards) {
  const budget = [];   // < $2
  const mid = [];      // $2 - $10
  const premium = [];  // > $10

  for (const card of missingCards) {
    const price = card.price ?? 0;
    if (price < 2) {
      budget.push(card);
    } else if (price <= 10) {
      mid.push(card);
    } else {
      premium.push(card);
    }
  }

  return {
    budget,
    mid,
    premium,
    totals: {
      budget: estimateTotalCost(budget),
      mid: estimateTotalCost(mid),
      premium: estimateTotalCost(premium),
      overall: estimateTotalCost(missingCards),
    },
  };
}

export default generatePurchaseList;
