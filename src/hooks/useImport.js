import { useState, useCallback, useRef, useEffect } from 'react';
import { parseCardList } from '../services/parsers/cardListParser.js';
import { getCardByName, getCardsByNames } from '../services/api/scryfall.js';
import useCollectionStore from '../stores/useCollectionStore.js';

/**
 * Strip set codes, collector numbers, tags, and other export suffixes.
 *
 *   "Abundant Harvest (cmm) 269 [Draw] ^Have,#37d67a^"  ->  "Abundant Harvest"
 *   "Imperious Perfect (fdn) 719 *F* [Tokens]"          ->  "Imperious Perfect"
 *   "Lathril, Blade of the Elves (fdn) 242 [Commander{top}]" -> "Lathril, Blade of the Elves"
 *   "Trystan, Callous Cultivator // Trystan, Penitent Culler (ecl) 199 [Creature]"
 *       -> "Trystan, Callous Cultivator"
 *   "Greenhouse // Rickety Gazebo (dsk) 181" -> "Greenhouse"
 */
function cleanCardName(raw) {
  let name = raw.trim();
  // 1. Remove ^...^ tags (Archidekt ownership/color tags)
  name = name.replace(/\s*\^[^^]*\^/g, '').trim();
  // 2. Remove all [...] bracket suffixes (category tags like [Draw], [Commander{top}])
  name = name.replace(/\s*\[[^\]]*\]/g, '').trim();
  // 3. Remove trailing foil indicators (*F*, ***, etc.)
  name = name.replace(/\s*\*[^*]*\*/g, '').trim();
  // 4. Remove (set) collector-number pattern, e.g. "(cmm) 269" or "(plst) DD1-4"
  name = name.replace(/\s*\([^)]*\)\s*[\w-]*/g, '').trim();
  // 5. Strip back face of double-faced/split cards (keep front face only)
  //    "Greenhouse // Rickety Gazebo" -> "Greenhouse"
  //    Scryfall /cards/collection matches on front face name only
  name = name.replace(/\s*\/\/\s*.+$/, '').trim();
  // 6. Remove any remaining trailing bare numbers
  name = name.replace(/\s+\d+\s*$/, '').trim();
  return name;
}

/**
 * Steps in the import workflow:
 *   'input'     -> User pastes or uploads card data.
 *   'parsing'   -> Text is being parsed into card entries.
 *   'preview'   -> Parsed cards shown for user review.
 *   'resolving' -> Looking up cards on Scryfall for scryfallId / oracleId.
 *   'importing' -> Writing resolved cards to the collection store.
 *   'done'      -> Import complete.
 */

const INITIAL_STATE = {
  step: 'input',
  parsedCards: [],
  resolvedCards: [],
  errors: [],
  progress: { current: 0, total: 0 },
};

/**
 * Attempt to auto-detect the import format from the input text.
 *
 * Heuristics:
 *  - If lines contain commas and a header row, treat as CSV.
 *  - Otherwise treat as a plain-text card list.
 *
 * @param {string} text
 * @returns {'csv'|'text'}
 */
function detectFormat(text) {
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return 'text';

  const firstLine = lines[0].toLowerCase();
  // CSV typically has a header with "name" or "card" and commas.
  const commaCount = (firstLine.match(/,/g) || []).length;
  if (
    commaCount >= 1 &&
    (firstLine.includes('name') ||
      firstLine.includes('card') ||
      firstLine.includes('quantity') ||
      firstLine.includes('count'))
  ) {
    return 'csv';
  }

  return 'text';
}

/**
 * Parse a CSV string into card entries.
 * Expects headers in the first row; looks for name/card and quantity/count/qty columns.
 *
 * @param {string} text
 * @returns {Array<{name: string, quantity: number}>}
 */
function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];

  // Parse header row.
  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/"/g, ''));

  const nameIdx = headers.findIndex(
    (h) => h === 'name' || h === 'card' || h === 'card_name' || h === 'cardname',
  );
  const qtyIdx = headers.findIndex(
    (h) => h === 'quantity' || h === 'count' || h === 'qty' || h === 'amount',
  );

  if (nameIdx === -1) return [];

  const entries = [];

  for (let i = 1; i < lines.length; i++) {
    const row = lines[i];
    if (!row.trim()) continue;

    // Naive CSV split (handles quoted fields with commas).
    const fields = [];
    let current = '';
    let inQuotes = false;

    for (const ch of row) {
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        fields.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    fields.push(current.trim());

    const rawName = (fields[nameIdx] ?? '').replace(/"/g, '').trim();
    const name = cleanCardName(rawName);
    const quantity = qtyIdx !== -1 ? parseInt(fields[qtyIdx], 10) || 1 : 1;

    if (name) {
      entries.push({ name, quantity });
    }
  }

  return entries;
}

/**
 * Custom hook for the card import workflow.
 *
 * Provides a multi-step process: parse input text, resolve card names against
 * Scryfall (to get scryfallId / oracleId), preview, and confirm import.
 *
 * @returns {{
 *   step: string,
 *   parsedCards: Array<{name: string, quantity: number}>,
 *   resolvedCards: Array<object>,
 *   errors: Array<{name: string, error: string}>,
 *   progress: {current: number, total: number},
 *   parseInput: (text: string, format?: string) => void,
 *   resolveCards: () => Promise<void>,
 *   confirmImport: (source?: string) => Promise<void>,
 *   reset: () => void,
 *   removeCard: (index: number) => void,
 *   updateQuantity: (index: number, quantity: number) => void,
 * }}
 */
export function useImport() {
  const [state, setState] = useState({ ...INITIAL_STATE });
  const addCards = useCollectionStore((s) => s.addCards);

  // Keep a ref to the latest state so async callbacks avoid stale closures.
  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);

  // Track whether the component is still mounted and the current operation
  // hasn't been cancelled.
  const cancelledRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancelledRef.current = true;
    };
  }, []);

  /**
   * Parse raw input text into card entries.
   *
   * @param {string} text - Raw card list or CSV text.
   * @param {string} [format] - 'text', 'csv', or undefined for auto-detect.
   */
  const parseInput = useCallback((text, format) => {
    setState((prev) => ({ ...prev, step: 'parsing', errors: [] }));

    try {
      const detectedFormat = format || detectFormat(text);
      let parsed;

      if (detectedFormat === 'csv') {
        parsed = parseCsv(text);
      } else {
        const result = parseCardList(text);
        // Combine mainboard and sideboard for import purposes.
        parsed = [...result.mainboard, ...result.sideboard];
      }

      if (parsed.length === 0) {
        setState((prev) => ({
          ...prev,
          step: 'input',
          errors: [{ name: '', error: 'No valid card entries found in the input.' }],
        }));
        return;
      }

      // Merge duplicate names (same card listed multiple times).
      const merged = new Map();
      for (const entry of parsed) {
        const key = entry.name.toLowerCase();
        if (merged.has(key)) {
          const existing = merged.get(key);
          existing.quantity += entry.quantity;
        } else {
          merged.set(key, { ...entry });
        }
      }

      setState((prev) => ({
        ...prev,
        step: 'preview',
        parsedCards: Array.from(merged.values()),
      }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        step: 'input',
        errors: [{ name: '', error: `Parse error: ${err.message}` }],
      }));
    }
  }, []);

  /**
   * Look up each parsed card name to retrieve metadata and images.
   *
   * @param {'scryfall'|'gatherer'} [source='scryfall'] - Primary API source.
   *   'scryfall' uses Scryfall batch + Gatherer fallback.
   *   'gatherer' uses Gatherer as primary + Scryfall fallback.
   */
  const resolveCards = useCallback(async (source = 'scryfall') => {
    cancelledRef.current = false;
    const currentParsed = stateRef.current.parsedCards;

    setState((prev) => ({
      ...prev,
      step: 'resolving',
      resolvedCards: [],
      errors: [],
      progress: { current: 0, total: currentParsed.length },
    }));

    try {
      const cleanedNames = currentParsed.map((entry) => cleanCardName(entry.name));
      const foundMap = new Map();

      // Scryfall batch lookup
      const scryfall = await getCardsByNames(cleanedNames);
      if (cancelledRef.current || !mountedRef.current) return;
      for (const card of scryfall.found) {
        foundMap.set(card.name.toLowerCase(), card);
      }

      if (mountedRef.current) {
        setState((prev) => ({
          ...prev,
          progress: { current: foundMap.size, total: currentParsed.length },
        }));
      }

      if (cancelledRef.current || !mountedRef.current) return;

      // ── Build final resolved / errors lists ──
      const resolved = [];
      const errors = [];

      for (const entry of currentParsed) {
        const cleanName = cleanCardName(entry.name).toLowerCase();
        const card = foundMap.get(cleanName);
        if (card) {
          resolved.push({ ...card, quantity: entry.quantity, originalName: entry.name });
        } else {
          errors.push({ name: entry.name, error: 'Card not found' });
        }
      }

      setState((prev) => ({
        ...prev,
        progress: { current: currentParsed.length, total: currentParsed.length },
      }));

      if (mountedRef.current && !cancelledRef.current) {
        setState((prev) => ({
          ...prev,
          step: 'resolved',
          resolvedCards: resolved,
          errors,
        }));
      }
    } catch (err) {
      if (mountedRef.current) {
        setState((prev) => ({
          ...prev,
          step: 'preview',
          errors: [{ name: '', error: `Lookup failed: ${err.message}` }],
        }));
      }
    }
  }, []);

  /**
   * Confirm and write resolved cards to the collection store.
   *
   * @param {string} [source='import'] - The source label for the imported cards.
   */
  const confirmImport = useCallback(
    async (source = 'import') => {
      const cardsToImport = stateRef.current.resolvedCards;

      if (cardsToImport.length === 0) return;

      setState((prev) => ({
        ...prev,
        step: 'importing',
        progress: { current: 0, total: cardsToImport.length },
      }));

      try {
        const entries = cardsToImport.map((card) => ({
          scryfallId: card.scryfallId,
          oracleId: card.oracleId,
          name: card.name,
          quantity: card.quantity,
          foil: false,
          set: card.set ?? '',
          collectorNumber: card.collectorNumber ?? '',
          source,
          colors: card.colors ?? [],
          colorIdentity: card.colorIdentity ?? [],
          price: parseFloat(card.prices?.usd ?? 0) || 0,
          imageUris: card.imageUris ?? null,
        }));

        await addCards(entries);

        if (mountedRef.current) {
          setState((prev) => ({
            ...prev,
            step: 'done',
            progress: { current: cardsToImport.length, total: cardsToImport.length },
          }));
        }
      } catch (err) {
        if (mountedRef.current) {
          setState((prev) => ({
            ...prev,
            step: 'preview',
            errors: [
              ...prev.errors,
              { name: '', error: `Import failed: ${err.message}` },
            ],
          }));
        }
      }
    },
    [addCards],
  );

  /**
   * Reset the entire import workflow back to the initial state.
   */
  const reset = useCallback(() => {
    cancelledRef.current = true;
    setState({ ...INITIAL_STATE });
  }, []);

  /**
   * Remove a card from the parsed list by index.
   */
  const removeCard = useCallback((index) => {
    setState((prev) => {
      const next = [...prev.parsedCards];
      next.splice(index, 1);
      return { ...prev, parsedCards: next };
    });
  }, []);

  /**
   * Update the quantity of a parsed card by index.
   */
  const updateQuantity = useCallback((index, quantity) => {
    setState((prev) => {
      const next = [...prev.parsedCards];
      if (next[index]) {
        next[index] = { ...next[index], quantity: Math.max(1, quantity) };
      }
      return { ...prev, parsedCards: next };
    });
  }, []);

  return {
    step: state.step,
    parsedCards: state.parsedCards,
    resolvedCards: state.resolvedCards,
    errors: state.errors,
    progress: state.progress,
    parseInput,
    resolveCards,
    confirmImport,
    reset,
    removeCard,
    updateQuantity,
  };
}
