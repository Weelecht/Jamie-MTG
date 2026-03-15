import { create } from 'zustand';
import db from '../services/db/database.js';

// ───────────────────────── Lazy service imports ─────────────────────────
// The moxfield and archidekt service modules may not exist yet.  We use
// dynamic imports so the store itself never throws at parse time.
// Each helper caches its module after the first successful import.

let moxfieldService = null;
let archidektService = null;

async function getMoxfieldService() {
  if (!moxfieldService) {
    try {
      moxfieldService = await import('../services/api/moxfield.js');
    } catch {
      console.warn('[useDeckStore] moxfield service not available');
    }
  }
  return moxfieldService;
}

async function getArchidektService() {
  if (!archidektService) {
    try {
      archidektService = await import('../services/api/archidekt.js');
    } catch {
      console.warn('[useDeckStore] archidekt service not available');
    }
  }
  return archidektService;
}

// ────────────────────────── Normalization ──────────────────────────────
/**
 * Normalize a deck object coming from any external source into a
 * consistent shape before storing it.
 */
function normalizeDeck(raw, source) {
  return {
    id: raw.id ?? raw.publicId ?? raw.slug ?? String(Date.now()),
    name: raw.name ?? 'Untitled',
    format: raw.format ?? raw.formatName ?? 'unknown',
    author: raw.author ?? raw.createdByUser?.userName ?? raw.owner ?? 'Unknown',
    description: raw.description ?? '',
    source,
    mainboard: raw.mainboard ?? raw.cards ?? [],
    sideboard: raw.sideboard ?? [],
    commander: raw.commander ?? raw.commanders ?? null,
    colors: raw.colors ?? raw.colorIdentity ?? [],
    cardCount: raw.cardCount ?? raw.mainboardCount ?? 0,
    likes: raw.likes ?? raw.likeCount ?? raw.viewCount ?? 0,
    createdAt: raw.createdAt ?? raw.createdAtUtc ?? null,
    updatedAt: raw.updatedAt ?? raw.lastUpdatedAtUtc ?? null,
    fetchedAt: new Date().toISOString(),
  };
}

// ──────────────────────────── Store ────────────────────────────────────

const useDeckStore = create((set, get) => ({
  // ───────────────── State ────────────────────
  decks: [],
  loading: false,
  currentDeck: null,
  filters: {
    format: 'all',
    source: 'all',
    search: '',
  },

  // ───────────────── Actions ──────────────────

  /**
   * Fetch popular / trending decks from the selected source.
   *
   * @param {'standard'|'modern'|'commander'|'pioneer'|'pauper'|string} [format='commander']
   * @param {number} [page=1]
   * @param {'moxfield'|'archidekt'|'all'} [source='all']
   */
  async fetchPopularDecks(format = 'commander', page = 1, source = 'all') {
    set({ loading: true });

    try {
      const results = [];

      // Moxfield
      if (source === 'all' || source === 'moxfield') {
        const svc = await getMoxfieldService();
        if (svc) {
          const fn = svc.getPopularDecks ?? svc.default?.getPopularDecks;
          if (fn) {
            const data = await fn(format, page);
            // getPopularDecks returns { decks, hasMore }
            const rawDecks = data?.decks ?? (Array.isArray(data) ? data : data?.data ?? []);
            results.push(...rawDecks);
          }
        }
      }

      // Archidekt
      if (source === 'all' || source === 'archidekt') {
        const svc = await getArchidektService();
        if (svc) {
          const fn = svc.getPopularDecks ?? svc.default?.getPopularDecks;
          if (fn) {
            const data = await fn(format, page);
            const rawDecks = data?.decks ?? (Array.isArray(data) ? data : data?.data ?? []);
            results.push(...rawDecks);
          }
        }
      }

      // The services already persist to Dexie and return normalized decks.
      // Merge with existing decks (avoid duplicates by id+source).
      const existing = get().decks;
      const seen = new Set(results.map((d) => `${d.id}::${d.source}`));
      const merged = [
        ...results,
        ...existing.filter((d) => !seen.has(`${d.id}::${d.source}`)),
      ];

      set({ decks: merged, loading: false });
    } catch (err) {
      console.error('[useDeckStore] fetchPopularDecks failed:', err);
      set({ loading: false });
    }
  },

  /**
   * Fetch the full detail of a single deck.
   *
   * @param {string} id     - Deck identifier.
   * @param {'moxfield'|'archidekt'} source
   */
  async fetchDeckDetail(id, source) {
    set({ loading: true });

    try {
      // First, check if we already have the deck in memory or Dexie
      // (handles 'user' source and previously cached decks)
      const existing = get().decks;
      const cached = existing.find(
        (d) => d.id === id && d.source === source,
      );

      if (cached && cached.mainboard?.length > 0) {
        set({ currentDeck: cached, loading: false });
        return;
      }

      // Also check Dexie
      try {
        const dbDeck = await db.decks.get(id);
        if (dbDeck && dbDeck.mainboard?.length > 0) {
          set({ currentDeck: dbDeck, loading: false });
          return;
        }
      } catch {
        // Continue to API fetch
      }

      // Strip the source prefix from the ID for API calls.
      // IDs are stored as "moxfield-abc123" or "archidekt-12345"
      // but the APIs expect just "abc123" or "12345".
      const rawId = id.replace(/^(moxfield|archidekt)-/, '');

      let raw = null;

      if (source === 'moxfield') {
        const svc = await getMoxfieldService();
        if (svc) {
          const fn = svc.getDeckById ?? svc.default?.getDeckById;
          if (fn) {
            raw = await fn(rawId);
          }
        }
      } else if (source === 'archidekt') {
        const svc = await getArchidektService();
        if (svc) {
          const fn = svc.getDeckById ?? svc.default?.getDeckById;
          if (fn) {
            raw = await fn(rawId);
          }
        }
      }

      if (raw) {
        // The services already normalize and cache in Dexie,
        // so raw is already our deck record shape
        const deck = raw.mainboard ? raw : normalizeDeck(raw, source);
        await db.decks.put(deck);

        const decks = get().decks;
        const idx = decks.findIndex(
          (d) => d.id === deck.id && d.source === deck.source,
        );

        const nextDecks =
          idx >= 0
            ? decks.map((d, i) => (i === idx ? deck : d))
            : [...decks, deck];

        set({ currentDeck: deck, decks: nextDecks, loading: false });
      } else {
        // Couldn't fetch from API — fall back to whatever we have cached
        if (cached) {
          set({ currentDeck: cached, loading: false });
        } else {
          set({ loading: false });
        }
      }
    } catch (err) {
      console.error('[useDeckStore] fetchDeckDetail failed:', err);
      set({ loading: false });
    }
  },

  /**
   * Set the currently viewed deck.
   *
   * @param {object|null} deck
   */
  setCurrentDeck(deck) {
    set({ currentDeck: deck });
  },

  /**
   * Merge partial filter updates into the current filter state.
   *
   * @param {Partial<{format:string, source:string, search:string}>} filters
   */
  setFilters(filters) {
    set((state) => ({
      filters: { ...state.filters, ...filters },
    }));
  },

  /**
   * Return the decks list filtered by the current filter criteria.
   *
   * @returns {Array} filtered decks.
   */
  getFilteredDecks() {
    const { decks, filters } = get();
    const { format, source, search } = filters;
    const searchLower = search.toLowerCase();

    return decks.filter((deck) => {
      if (format !== 'all' && deck.format !== format) return false;
      if (source !== 'all' && deck.source !== source) return false;
      if (
        searchLower &&
        !deck.name.toLowerCase().includes(searchLower) &&
        !(deck.author ?? '').toLowerCase().includes(searchLower)
      ) {
        return false;
      }
      return true;
    });
  },

  /**
   * Load cached decks from Dexie (IndexedDB) into the store.
   * Intended to be called on application startup.
   */
  async loadCachedDecks() {
    set({ loading: true });

    try {
      const rows = await db.decks.toArray();
      set({ decks: rows, loading: false });
    } catch (err) {
      console.error('[useDeckStore] loadCachedDecks failed:', err);
      set({ loading: false });
    }
  },

  /**
   * Persist a user-created deck to Dexie and add it to the in-memory
   * deck list.
   *
   * @param {object} deck - A deck object.  Must include at least `name`.
   */
  async saveUserDeck(deck) {
    const record = {
      ...deck,
      id: deck.id ?? `user-${Date.now()}`,
      source: 'user',
      format: deck.format ?? 'unknown',
      author: deck.author ?? 'You',
      fetchedAt: new Date().toISOString(),
    };

    try {
      await db.decks.put(record);

      const existing = get().decks;
      const idx = existing.findIndex(
        (d) => d.id === record.id && d.source === record.source,
      );

      const nextDecks =
        idx >= 0
          ? existing.map((d, i) => (i === idx ? record : d))
          : [...existing, record];

      set({ decks: nextDecks });
    } catch (err) {
      console.error('[useDeckStore] saveUserDeck failed:', err);
    }
  },
  /**
   * Delete a deck by id from both Dexie and in-memory state.
   *
   * @param {string} deckId - The deck id to delete.
   */
  async deleteDeck(deckId) {
    try {
      await db.decks.delete(deckId);
    } catch {
      // May fail if the key doesn't exist — that's fine
    }

    const existing = get().decks;
    const nextDecks = existing.filter((d) => d.id !== deckId);
    const currentDeck = get().currentDeck;

    set({
      decks: nextDecks,
      currentDeck: currentDeck?.id === deckId ? null : currentDeck,
    });
  },
}));

export { useDeckStore };
export default useDeckStore;
