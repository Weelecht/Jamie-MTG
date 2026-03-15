import { useMemo } from 'react';
import useCollectionStore from '../stores/useCollectionStore.js';
import { matchDeckToCollection } from '../services/matching/deckMatcher.js';

/**
 * Custom hook that compares a deck against the user's collection and returns
 * ownership statistics, missing cards, and estimated cost.
 *
 * Matching is done by oracleId so that different printings of the same card
 * all count toward ownership.
 *
 * @param {object|null} deck - Deck object with `mainboard` and optionally
 *   `sideboard` arrays, where each entry is { name, quantity, oracleId?, price? }.
 * @returns {{
 *   ownedCount: number,
 *   totalCount: number,
 *   percentage: number,
 *   missingCards: Array<{name: string, quantity: number, quantityOwned: number, quantityNeeded: number, price: number}>,
 *   ownedCards: Array<{name: string, quantity: number, quantityOwned: number}>,
 *   estimatedCost: number,
 *   isComplete: boolean,
 * }}
 */
export function useDeckMatch(deck) {
  const cards = useCollectionStore((state) => state.cards);
  const getCollectionByOracleId = useCollectionStore(
    (state) => state.getCollectionByOracleId,
  );

  const matchResult = useMemo(() => {
    const empty = {
      ownedCount: 0,
      totalCount: 0,
      percentage: 0,
      missingCards: [],
      ownedCards: [],
      estimatedCost: 0,
      isComplete: false,
    };

    if (!deck) return empty;

    const mainboard = deck.mainboard ?? [];
    const sideboard = deck.sideboard ?? [];
    const allCards = [...mainboard, ...sideboard];

    if (allCards.length === 0) return empty;

    const collectionByOracleId = getCollectionByOracleId();
    const result = matchDeckToCollection({ mainboard, sideboard }, collectionByOracleId);

    // Build the missing cards list with price information.
    const missingCards = result.missingCards.map((card) => {
      const price = parseFloat(card.price ?? card.prices?.usd ?? 0) || 0;
      return {
        name: card.name,
        quantity: card.quantity,
        quantityOwned: card.quantityOwned,
        quantityNeeded: card.quantityNeeded,
        price,
      };
    });

    // Calculate estimated cost from missing cards.
    const estimatedCost = missingCards.reduce(
      (sum, card) => sum + card.price * card.quantityNeeded,
      0,
    );

    return {
      ownedCount: result.ownedCount,
      totalCount: result.totalCount,
      percentage: result.percentage,
      missingCards,
      ownedCards: result.ownedCards,
      estimatedCost: Math.round(estimatedCost * 100) / 100,
      isComplete: result.ownedCount >= result.totalCount,
    };
  }, [deck, cards, getCollectionByOracleId]);

  return matchResult;
}
