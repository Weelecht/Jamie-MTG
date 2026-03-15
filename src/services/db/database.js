import Dexie from 'dexie';

const db = new Dexie('JamieMTG');

db.version(1).stores({
  cards: 'scryfallId, oracleId, name, cmc, *colors, *colorIdentity, set, rarity',
  collection: '++id, scryfallId, oracleId, name, set, collectorNumber, source, addedAt',
  decks: 'id, source, format, name, author, fetchedAt',
});

db.version(2).stores({
  cards: 'scryfallId, oracleId, name, cmc, *colors, *colorIdentity, set, rarity',
  collection: '++id, scryfallId, oracleId, name, set, collectorNumber, source, addedAt',
  decks: 'id, source, format, name, author, fetchedAt',
  archetypeCache: 'archetypeId, format, fetchedAt',
});

/**
 * Clear all cached card data (useful when cache is stale).
 */
export async function clearCardCache() {
  await db.cards.clear();
}

/**
 * Clear all stored decks.
 */
export async function clearDecks() {
  await db.decks.clear();
}

/**
 * Clear the entire collection.
 */
export async function clearCollection() {
  await db.collection.clear();
}

/**
 * Get database size estimates for diagnostics.
 */
export async function getDatabaseStats() {
  const [cardCount, collectionCount, deckCount] = await Promise.all([
    db.cards.count(),
    db.collection.count(),
    db.decks.count(),
  ]);

  return {
    cards: cardCount,
    collection: collectionCount,
    decks: deckCount,
  };
}

export { db };
export default db;
