/**
 * OCR result matching using Fuse.js for fuzzy card name lookup.
 *
 * After the OCR engine extracts text from a card image, this module
 * matches it against a known index of card names using fuzzy matching,
 * returning ranked candidates with confidence scores.
 */

import Fuse from 'fuse.js';
import { getCardByName } from '../api/scryfall.js';

// ---------------------------------------------------------------------------
// Fuse.js configuration
// ---------------------------------------------------------------------------

const FUSE_OPTIONS = {
  // Search within each string (card names are the items directly).
  isCaseSensitive: false,
  includeScore: true,
  shouldSort: true,
  threshold: 0.4,          // Allow moderate fuzziness for OCR typos.
  distance: 100,
  minMatchCharLength: 2,
  // When items are plain strings, we don't need `keys`.
};

// ---------------------------------------------------------------------------
// Index management
// ---------------------------------------------------------------------------

/**
 * Create a Fuse.js index from an array of card names.
 *
 * @param {string[]} cardNames - Array of known card names.
 * @returns {Fuse} A Fuse.js instance ready for searching.
 */
export function createCardIndex(cardNames) {
  if (!Array.isArray(cardNames) || cardNames.length === 0) {
    return new Fuse([], FUSE_OPTIONS);
  }

  // Fuse.js can search plain string arrays directly.
  return new Fuse(cardNames, FUSE_OPTIONS);
}

/**
 * Create a Fuse.js index from card objects (richer data for display).
 *
 * @param {Array<{name: string, scryfallId?: string, oracleId?: string}>} cards
 * @returns {Fuse}
 */
export function createCardObjectIndex(cards) {
  if (!Array.isArray(cards) || cards.length === 0) {
    return new Fuse([], { ...FUSE_OPTIONS, keys: ['name'] });
  }

  return new Fuse(cards, { ...FUSE_OPTIONS, keys: ['name'] });
}

// ---------------------------------------------------------------------------
// Matching
// ---------------------------------------------------------------------------

/**
 * Match OCR text against a Fuse.js card index.
 *
 * Returns the top candidates ranked by match confidence.
 *
 * @param {string} ocrText - Raw or cleaned text from OCR.
 * @param {Fuse} fuseIndex - Fuse.js index created with createCardIndex().
 * @param {number} [limit=5] - Maximum number of candidates to return.
 * @returns {Array<{name: string, confidence: number, score: number}>}
 *   Candidates sorted by confidence (highest first). `score` is the raw
 *   Fuse.js score (0 = perfect match, 1 = no match); `confidence` is
 *   a normalized 0-100 percentage.
 */
export function matchOCRResult(ocrText, fuseIndex, limit = 5) {
  if (!ocrText || !fuseIndex) return [];

  // Clean the input: OCR often produces artifacts.
  const cleaned = ocrText.trim();
  if (cleaned.length === 0) return [];

  const results = fuseIndex.search(cleaned, { limit });

  return results.map((result) => {
    // Fuse.js score: 0 = perfect match, 1 = no match.
    const rawScore = result.score ?? 1;
    const confidence = Math.round((1 - rawScore) * 100);

    // The item can be a plain string or an object with a `name` field.
    const name = typeof result.item === 'string' ? result.item : result.item.name;

    return {
      name,
      confidence,
      score: rawScore,
      item: result.item,
    };
  });
}

/**
 * Try multiple OCR text variants to improve matching.
 *
 * OCR can misread characters (e.g., 'l' -> '1', 'O' -> '0'). This function
 * tries the original text plus common substitutions and returns the best
 * overall results.
 *
 * @param {string} ocrText
 * @param {Fuse} fuseIndex
 * @param {number} [limit=5]
 * @returns {Array<{name: string, confidence: number, score: number}>}
 */
export function matchWithVariants(ocrText, fuseIndex, limit = 5) {
  if (!ocrText || !fuseIndex) return [];

  // Common OCR substitutions.
  const variants = [
    ocrText,
    ocrText.replace(/1/g, 'l'),
    ocrText.replace(/0/g, 'O'),
    ocrText.replace(/1/g, 'I'),
    ocrText.replace(/5/g, 'S'),
    ocrText.replace(/8/g, 'B'),
  ];

  // Deduplicate variants.
  const uniqueVariants = [...new Set(variants)];

  // Collect all results across variants.
  const allResults = new Map();

  for (const variant of uniqueVariants) {
    const results = matchOCRResult(variant, fuseIndex, limit);
    for (const result of results) {
      const existing = allResults.get(result.name);
      if (!existing || result.confidence > existing.confidence) {
        allResults.set(result.name, result);
      }
    }
  }

  // Sort by confidence and return top results.
  return Array.from(allResults.values())
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// Verification
// ---------------------------------------------------------------------------

/**
 * Verify that a card name exists by looking it up on Scryfall.
 *
 * @param {string} cardName - The card name to verify.
 * @returns {Promise<{exists: boolean, card: object|null, error: string|null}>}
 */
export async function confirmAndLookup(cardName) {
  if (!cardName || cardName.trim().length === 0) {
    return { exists: false, card: null, error: 'Empty card name' };
  }

  try {
    const card = await getCardByName(cardName.trim(), true);
    return { exists: true, card, error: null };
  } catch (err) {
    return {
      exists: false,
      card: null,
      error: err.message || 'Card not found',
    };
  }
}

/**
 * Process an OCR result end-to-end: match against the index, then verify
 * the best match via Scryfall.
 *
 * @param {string} ocrText - OCR output text.
 * @param {Fuse} fuseIndex - Card name index.
 * @returns {Promise<{
 *   candidates: Array<{name: string, confidence: number}>,
 *   bestMatch: {name: string, confidence: number, card: object|null} | null,
 * }>}
 */
export async function processOCRResult(ocrText, fuseIndex) {
  const candidates = matchWithVariants(ocrText, fuseIndex, 5);

  if (candidates.length === 0) {
    return { candidates: [], bestMatch: null };
  }

  // Verify the top candidate.
  const best = candidates[0];
  const verification = await confirmAndLookup(best.name);

  return {
    candidates,
    bestMatch: verification.exists
      ? { name: best.name, confidence: best.confidence, card: verification.card }
      : null,
  };
}

export default {
  createCardIndex,
  createCardObjectIndex,
  matchOCRResult,
  matchWithVariants,
  confirmAndLookup,
  processOCRResult,
};
