import { create } from 'zustand';
import db from '../services/db/database.js';

/**
 * Build a compound key for duplicate detection.
 * Two entries are considered the same card when they share a Scryfall ID
 * and foil status.
 */
function compoundKey(scryfallId, foil) {
  return `${scryfallId}::${foil ? 'foil' : 'nonfoil'}`;
}

/**
 * Convert the cards object into summary statistics.
 */
function computeStatsFromCards(cards) {
  let totalCards = 0;
  let totalUnique = 0;
  let estimatedValue = 0;
  const colorBreakdown = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };

  for (const entry of Object.values(cards)) {
    totalUnique += 1;
    totalCards += entry.quantity;
    estimatedValue += (entry.price ?? 0) * entry.quantity;

    const colors = entry.colors ?? entry.colorIdentity ?? [];
    if (colors.length === 0) {
      colorBreakdown.C += entry.quantity;
    } else {
      for (const c of colors) {
        if (colorBreakdown[c] !== undefined) {
          colorBreakdown[c] += entry.quantity;
        }
      }
    }
  }

  return {
    totalCards,
    totalUnique,
    estimatedValue: Math.round(estimatedValue * 100) / 100,
    colorBreakdown,
  };
}

const useCollectionStore = create((set, get) => ({
  // ─────────────────────────── State ──────────────────────────────
  cards: {},
  loading: false,
  stats: {
    totalCards: 0,
    totalUnique: 0,
    estimatedValue: 0,
    colorBreakdown: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  },

  // ─────────────────────────── Actions ────────────────────────────

  /**
   * Load every entry from the Dexie `collection` table into the store.
   */
  async loadCollection() {
    set({ loading: true });

    try {
      const rows = await db.collection.toArray();

      // Enrich entries from the Scryfall card cache (imageUris, typeLine, cmc, rarity, etc.)
      const allIds = rows.map((r) => r.scryfallId);
      if (allIds.length > 0) {
        const cached = await db.cards.where('scryfallId').anyOf(allIds).toArray();
        const cacheMap = new Map(cached.map((c) => [c.scryfallId, c]));

        for (const row of rows) {
          const hit = cacheMap.get(row.scryfallId);
          if (hit) {
            if (!row.imageUris && hit.imageUris) {
              row.imageUris = hit.imageUris;
            }
            row.typeLine = hit.typeLine ?? '';
            row.cmc = hit.cmc ?? 0;
            row.rarity = hit.rarity ?? '';
            row.manaCost = hit.manaCost ?? '';
            row.oracleText = hit.oracleText ?? '';
            row.legalities = hit.legalities ?? {};
            row.keywords = hit.keywords ?? [];
            if (hit.prices) row.prices = hit.prices;
            if (!row.colors?.length && hit.colors?.length) row.colors = hit.colors;
            if (!row.colorIdentity?.length && hit.colorIdentity?.length) row.colorIdentity = hit.colorIdentity;
          }
        }
      }

      const cards = {};

      for (const row of rows) {
        const key = compoundKey(row.scryfallId, row.foil);
        cards[key] = { ...row };
      }

      const stats = computeStatsFromCards(cards);
      set({ cards, stats, loading: false });
    } catch (err) {
      console.error('[useCollectionStore] loadCollection failed:', err);
      set({ loading: false });
    }
  },

  /**
   * Add one or more cards to the collection.
   *
   * If a card with the same scryfallId + foil status already exists its
   * quantity is incremented rather than creating a duplicate row.
   *
   * @param {Array<{scryfallId:string, oracleId:string, name:string, quantity?:number, foil?:boolean, set?:string, collectorNumber?:string, source?:string, colors?:string[], colorIdentity?:string[], price?:number}>} entries
   */
  async addCards(entries) {
    const { cards } = get();
    const nextCards = { ...cards };

    for (const entry of entries) {
      const key = compoundKey(entry.scryfallId, entry.foil);
      const qty = entry.quantity ?? 1;

      if (nextCards[key]) {
        // Card already exists — increment quantity.
        const existing = nextCards[key];
        const newQty = existing.quantity + qty;

        await db.collection.update(existing.id, { quantity: newQty });
        nextCards[key] = { ...existing, quantity: newQty };
      } else {
        // Brand-new entry.
        const record = {
          scryfallId: entry.scryfallId,
          oracleId: entry.oracleId,
          name: entry.name,
          quantity: qty,
          foil: entry.foil ?? false,
          set: entry.set ?? '',
          collectorNumber: entry.collectorNumber ?? '',
          source: entry.source ?? 'manual',
          colors: entry.colors ?? [],
          colorIdentity: entry.colorIdentity ?? [],
          price: entry.price ?? 0,
          imageUris: entry.imageUris ?? null,
          addedAt: new Date().toISOString(),
        };

        const id = await db.collection.add(record);
        nextCards[key] = { ...record, id };
      }
    }

    const stats = computeStatsFromCards(nextCards);
    set({ cards: nextCards, stats });
  },

  /**
   * Update the quantity of a specific collection entry by its Dexie id.
   * If the new quantity is 0 (or less), the entry is removed entirely.
   *
   * @param {number} id - The Dexie auto-incremented id.
   * @param {number} quantity - The new quantity.
   */
  async updateQuantity(id, quantity) {
    const { cards } = get();
    const nextCards = { ...cards };

    if (quantity <= 0) {
      // Delegate to removeCard for clean-up.
      await get().removeCard(id);
      return;
    }

    await db.collection.update(id, { quantity });

    // Update in-memory state.
    for (const [key, entry] of Object.entries(nextCards)) {
      if (entry.id === id) {
        nextCards[key] = { ...entry, quantity };
        break;
      }
    }

    const stats = computeStatsFromCards(nextCards);
    set({ cards: nextCards, stats });
  },

  /**
   * Completely remove a card from the collection.
   *
   * @param {number} id - The Dexie auto-incremented id.
   */
  async removeCard(id) {
    const { cards } = get();
    const nextCards = { ...cards };

    await db.collection.delete(id);

    for (const [key, entry] of Object.entries(nextCards)) {
      if (entry.id === id) {
        delete nextCards[key];
        break;
      }
    }

    const stats = computeStatsFromCards(nextCards);
    set({ cards: nextCards, stats });
  },

  /**
   * Wipe every entry from the collection (Dexie + in-memory).
   */
  async clearCollection() {
    await db.collection.clear();
    set({
      cards: {},
      stats: {
        totalCards: 0,
        totalUnique: 0,
        estimatedValue: 0,
        colorBreakdown: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
      },
    });
  },

  /**
   * Aggregate collection by oracleId, summing quantities across all
   * printings and foil variants.
   *
   * @returns {Map<string, number>} oracleId -> total quantity
   */
  getCollectionByOracleId() {
    const { cards } = get();
    const map = new Map();

    for (const entry of Object.values(cards)) {
      const prev = map.get(entry.oracleId) ?? 0;
      map.set(entry.oracleId, prev + entry.quantity);
    }

    return map;
  },

  /**
   * Aggregate collection by card name (lowercased), summing quantities
   * across all printings and foil variants.
   *
   * @returns {Map<string, number>} lowercase name -> total quantity
   */
  getCollectionByName() {
    const { cards } = get();
    const map = new Map();
    for (const entry of Object.values(cards)) {
      const key = entry.name.toLowerCase();
      const prev = map.get(key) ?? 0;
      map.set(key, prev + entry.quantity);
    }
    return map;
  },

  /**
   * Export the current collection as a CSV string.
   * Columns: name, scryfallId, oracleId, set, collectorNumber, quantity,
   *          foil, source, addedAt
   *
   * @returns {string} CSV text (including header row).
   */
  exportCsv() {
    const { cards } = get();
    const rows = Object.values(cards);

    const headers = [
      'name',
      'scryfallId',
      'oracleId',
      'set',
      'collectorNumber',
      'quantity',
      'foil',
      'source',
      'addedAt',
    ];

    const csvRows = [headers.join(',')];

    for (const row of rows) {
      const values = headers.map((h) => {
        const val = row[h] ?? '';
        // Wrap in quotes and escape internal quotes.
        const escaped = String(val).replace(/"/g, '""');
        return `"${escaped}"`;
      });
      csvRows.push(values.join(','));
    }

    return csvRows.join('\n');
  },

  /**
   * Recalculate stats from the current in-memory cards object.
   */
  computeStats() {
    const stats = computeStatsFromCards(get().cards);
    set({ stats });
  },
}));

export { useCollectionStore };
export default useCollectionStore;
