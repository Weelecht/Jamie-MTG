/**
 * Card scoring utility for deck generation.
 *
 * Scores candidate cards for a given deck slot using multiple factors:
 * meta frequency, role match, mana curve fit, and synergy density.
 */

import { classifyCard } from '../matching/themeAnalyzer.js';
import { recommendedCurve } from './rules.js';

// ---------------------------------------------------------------------------
// Scoring weights
// ---------------------------------------------------------------------------

const WEIGHTS = {
  META_FREQUENCY: 35,   // How often this card appears in real meta decks
  ROLE_FIT: 30,         // How well it matches the slot's role requirements
  CURVE_FIT: 15,        // Does its CMC fit the remaining curve needs?
  SYNERGY: 10,          // How many other cards in the deck does it synergize with?
  PRICE_PENALTY: 10,    // Penalty for expensive cards (budget mode)
};

// ---------------------------------------------------------------------------
// Role pattern matching
// ---------------------------------------------------------------------------

/**
 * Role-to-oracle-text patterns. Used to score how well a card fits a role
 * when we don't have Scryfall query results.
 */
const ROLE_PATTERNS = {
  payoff: [
    /\bwhenever you\b/i,
    /\bfor each\b/i,
    /\byou control get\b/i,
    /\btrigger\b/i,
  ],
  enabler: [
    /\blifelink\b/i,
    /\bcreate\b.*\btoken/i,
    /\bmill\b/i,
    /\bsacrifice\b/i,
    /\bprowess\b/i,
  ],
  removal: [
    /\bdestroy target\b/i,
    /\bexile target\b/i,
    /\bcounter target\b/i,
    /\bdeals? \d+ damage to\b/i,
    /\b-\d+\/-\d+/i,
    /\breturn target.*to.*owner's hand\b/i,
  ],
  ramp: [
    /\bsearch your library for.*land/i,
    /\badd\b.*\bmana\b/i,
    /\badd\b.*\{[WUBRGC]\}/i,
    /\bput.*land.*onto the battlefield\b/i,
  ],
  draw: [
    /\bdraw\b.*\bcards?\b/i,
    /\byou may draw\b/i,
    /\bscry\b/i,
  ],
  finisher: [
    /\bflying\b/i,
    /\btrample\b/i,
    /\bhaste\b/i,
    /\bdouble strike\b/i,
    /\beach opponent\b/i,
  ],
  protection: [
    /\bindestructible\b/i,
    /\bhexproof\b/i,
    /\bward\b/i,
    /\bprotection from\b/i,
    /\bcounter target\b/i,
  ],
  sweeper: [
    /\bdestroy all\b/i,
    /\bexile all\b/i,
    /\bdamage to each\b/i,
  ],
  flex: [], // Everything loosely fits flex
};

// ---------------------------------------------------------------------------
// Scoring functions
// ---------------------------------------------------------------------------

/**
 * Score a card's meta frequency (0-1).
 *
 * @param {object} card - Card object
 * @param {Map|null} referenceMap - Map of lowercase name -> {frequency}
 * @returns {number} Score 0-1
 */
function scoreMetaFrequency(card, referenceMap) {
  if (!referenceMap || referenceMap.size === 0) return 0.5; // Neutral if no data
  const entry = referenceMap.get(card.name?.toLowerCase());
  return entry ? entry.frequency : 0;
}

/**
 * Score how well a card fits a specific role (0-1).
 *
 * @param {object} card
 * @param {string} role - The slot role
 * @returns {number}
 */
function scoreRoleFit(card, role) {
  if (role === 'flex') return 0.6; // Everything is a decent flex card

  const oracleText = card.oracleText ?? card.oracle_text ?? '';
  const patterns = ROLE_PATTERNS[role] ?? [];

  if (patterns.length === 0) return 0.5;

  let hits = 0;
  for (const pattern of patterns) {
    if (pattern.test(oracleText)) hits++;
  }

  return Math.min(1, hits / Math.max(patterns.length * 0.3, 1));
}

/**
 * Score how well a card's CMC fits the current curve needs (0-1).
 *
 * @param {object} card
 * @param {object} currentCurve - { cmc: count } of cards already in deck
 * @param {number} deckSize - 60 or 100
 * @param {number} landCount
 * @returns {number}
 */
function scoreCurveFit(card, currentCurve, deckSize, landCount) {
  const cmc = Math.min(card.cmc ?? 0, 6);
  const format = deckSize >= 100 ? 'commander' : 'standard';
  const idealCurve = recommendedCurve(format, 'midrange');
  const nonLandSlots = deckSize - landCount;

  const idealCount = Math.round(idealCurve[cmc] * nonLandSlots);
  const currentCount = currentCurve[cmc] ?? 0;

  if (idealCount <= 0) return 0.3;
  if (currentCount >= idealCount) return 0.1; // Already full at this CMC
  if (currentCount < idealCount * 0.5) return 1.0; // Under-represented, high score

  return 0.5 + 0.5 * (1 - currentCount / idealCount);
}

/**
 * Score synergy with other cards already in the deck (0-1).
 *
 * @param {object} card
 * @param {Array<object>} deckSoFar - Cards already chosen
 * @returns {number}
 */
function scoreSynergy(card, deckSoFar) {
  if (deckSoFar.length === 0) return 0.5;

  const cardThemes = classifyCard(card);
  if (cardThemes.length === 0) return 0.3;

  let sharedThemeCount = 0;
  const sampleSize = Math.min(deckSoFar.length, 20);

  for (let i = 0; i < sampleSize; i++) {
    const otherThemes = classifyCard(deckSoFar[i]);
    const overlap = cardThemes.some((t) => otherThemes.includes(t));
    if (overlap) sharedThemeCount++;
  }

  return Math.min(1, sharedThemeCount / (sampleSize * 0.3));
}

/**
 * Penalty for expensive cards (used in budget mode). Returns 0-1 where
 * 1 = no penalty (cheap), 0 = maximum penalty (very expensive).
 *
 * @param {object} card
 * @param {number} [budgetThreshold=5] - Price above which penalty kicks in
 * @returns {number}
 */
function scorePricePenalty(card, budgetThreshold = 5) {
  const price = parseFloat(card.prices?.usd ?? card.price ?? 0) || 0;
  if (price <= budgetThreshold) return 1;
  // Gradually penalize: $5=1.0, $10=0.5, $20=0.25, $50=0.1
  return Math.max(0.05, budgetThreshold / price);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Score a candidate card for inclusion in a deck.
 *
 * @param {object} card - The candidate card
 * @param {object} context
 * @param {string} context.role - The slot role this card would fill
 * @param {Map|null} context.referenceMap - Meta frequency data
 * @param {object} context.currentCurve - Current mana curve of deck so far
 * @param {Array<object>} context.deckSoFar - Cards already chosen
 * @param {number} context.deckSize - 60 or 100
 * @param {number} context.landCount
 * @param {boolean} [context.budgetMode=false] - Apply price penalty
 * @param {number} [context.budgetThreshold=5] - USD threshold for budget penalty
 * @returns {number} Composite score (higher = better fit)
 */
export function scoreCard(card, context) {
  const {
    role,
    referenceMap = null,
    currentCurve = {},
    deckSoFar = [],
    deckSize = 60,
    landCount = 24,
    budgetMode = false,
    budgetThreshold = 5,
  } = context;

  const meta = scoreMetaFrequency(card, referenceMap);
  const roleFit = scoreRoleFit(card, role);
  const curve = scoreCurveFit(card, currentCurve, deckSize, landCount);
  const synergy = scoreSynergy(card, deckSoFar);

  let score =
    meta * WEIGHTS.META_FREQUENCY +
    roleFit * WEIGHTS.ROLE_FIT +
    curve * WEIGHTS.CURVE_FIT +
    synergy * WEIGHTS.SYNERGY;

  if (budgetMode) {
    score += scorePricePenalty(card, budgetThreshold) * WEIGHTS.PRICE_PENALTY;
  } else {
    score += WEIGHTS.PRICE_PENALTY; // Full points when not in budget mode
  }

  return score;
}

/**
 * Score and rank multiple candidate cards.
 *
 * @param {Array<object>} candidates
 * @param {object} context - Same as scoreCard context
 * @returns {Array<{card: object, score: number}>} Sorted by score descending
 */
export function rankCandidates(candidates, context) {
  return candidates
    .map((card) => ({ card, score: scoreCard(card, context) }))
    .sort((a, b) => b.score - a.score);
}

export default scoreCard;
