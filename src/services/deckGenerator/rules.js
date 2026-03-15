/**
 * MTG Comprehensive Rules enforcement for deck construction.
 *
 * References: MTG Comprehensive Rules (effective February 27, 2026)
 * Source: /MTG_Comprehensive_Rules.md
 *
 * This module encodes the official deck construction constraints from
 * sections 100 (General), 903 (Commander), and 702.124 (Partner).
 * The generator and validator use these to ensure every generated deck
 * is rules-legal.
 */

// ---------------------------------------------------------------------------
// Format construction parameters (Rules 100.2a, 903.5a, 903.12d)
// ---------------------------------------------------------------------------

/**
 * Deck construction parameters per format.
 *
 * Rule 100.2a: Constructed minimum deck size is 60 cards.
 * Rule 100.5:  There is no maximum deck size (except Commander).
 * Rule 903.5a: Commander decks contain exactly 100 cards.
 * Rule 903.12d: Brawl decks contain exactly 60 cards.
 */
export const FORMAT_RULES = {
  standard: {
    minDeckSize: 60,     // Rule 100.2a
    maxDeckSize: null,   // Rule 100.5 (no maximum)
    maxCopies: 4,        // Rule 100.2a
    sideboardSize: 15,   // Rule 100.4a
    startingLife: 20,
    singleton: false,
  },
  modern: {
    minDeckSize: 60,
    maxDeckSize: null,
    maxCopies: 4,
    sideboardSize: 15,
    startingLife: 20,
    singleton: false,
  },
  pioneer: {
    minDeckSize: 60,
    maxDeckSize: null,
    maxCopies: 4,
    sideboardSize: 15,
    startingLife: 20,
    singleton: false,
  },
  legacy: {
    minDeckSize: 60,
    maxDeckSize: null,
    maxCopies: 4,
    sideboardSize: 15,
    startingLife: 20,
    singleton: false,
  },
  vintage: {
    minDeckSize: 60,
    maxDeckSize: null,
    maxCopies: 4,
    sideboardSize: 15,
    startingLife: 20,
    singleton: false,
  },
  pauper: {
    minDeckSize: 60,
    maxDeckSize: null,
    maxCopies: 4,
    sideboardSize: 15,
    startingLife: 20,
    singleton: false,
  },
  historic: {
    minDeckSize: 60,
    maxDeckSize: null,
    maxCopies: 4,
    sideboardSize: 15,
    startingLife: 20,
    singleton: false,
  },
  alchemy: {
    minDeckSize: 60,
    maxDeckSize: null,
    maxCopies: 4,
    sideboardSize: 15,
    startingLife: 20,
    singleton: false,
  },
  commander: {
    minDeckSize: 100,    // Rule 903.5a (exactly 100 including commander)
    maxDeckSize: 100,    // Rule 903.5a
    maxCopies: 1,        // Rule 903.5b (singleton except basic lands)
    sideboardSize: 0,    // Rule 903.5e (no sideboards)
    startingLife: 40,    // Rule 903.7
    singleton: true,     // Rule 903.5b
  },
  brawl: {
    minDeckSize: 60,     // Rule 903.12d
    maxDeckSize: 60,     // Rule 903.12d
    maxCopies: 1,
    sideboardSize: 0,
    startingLife: 25,    // Rule 903.12f (two-player)
    singleton: true,
  },
};

/**
 * Get format rules, falling back to standard constructed defaults.
 * @param {string} format
 * @returns {object}
 */
export function getFormatRules(format) {
  return FORMAT_RULES[format?.toLowerCase()] ?? FORMAT_RULES.standard;
}

// ---------------------------------------------------------------------------
// Basic land definitions (Rules 305.6, 903.5d)
// ---------------------------------------------------------------------------

/**
 * The five basic land types and the colors of mana they produce.
 *
 * Rule 305.6: The basic land types are Plains, Island, Swamp, Mountain,
 * and Forest. Each has a mana ability associated with it.
 *
 * Rule 903.5d: A card with a basic land type may be included in a
 * Commander deck only if each color of mana it could produce is
 * included in the commander's color identity.
 */
export const BASIC_LANDS = {
  Plains:   { color: 'W', type: 'Plains' },
  Island:   { color: 'U', type: 'Island' },
  Swamp:    { color: 'B', type: 'Swamp' },
  Mountain: { color: 'R', type: 'Mountain' },
  Forest:   { color: 'G', type: 'Forest' },
};

/**
 * Map from color letter to basic land name.
 */
export const COLOR_TO_BASIC = {
  W: 'Plains',
  U: 'Island',
  B: 'Swamp',
  R: 'Mountain',
  G: 'Forest',
};

/**
 * Names of all basic lands (for the unlimited-copies exception).
 *
 * Rule 100.2a: "Any number of basic land cards" (no copy limit).
 * Rule 903.5b: "Other than basic lands, each card must have a
 * different English name."
 */
export const BASIC_LAND_NAMES = new Set([
  'Plains', 'Island', 'Swamp', 'Mountain', 'Forest',
  // Snow basics (also basic lands per Rule 205.4c)
  'Snow-Covered Plains', 'Snow-Covered Island', 'Snow-Covered Swamp',
  'Snow-Covered Mountain', 'Snow-Covered Forest',
  // Wastes (basic but colorless)
  'Wastes',
]);

// ---------------------------------------------------------------------------
// Copy-limit exceptions (Rules 100.2a, 101.1, 903.5b)
// ---------------------------------------------------------------------------

/**
 * Patterns in oracle text that grant an exception to the copy limit.
 *
 * Rule 101.1: "Whenever a card's text directly contradicts these rules,
 * the card takes precedence."
 *
 * Cards like Relentless Rats, Rat Colony, Shadowborn Apostle, Dragon's
 * Approach, Persistent Petitioners, Slime Against Humanity, etc. have
 * oracle text that explicitly overrides the 4-of / singleton rule.
 */
const UNLIMITED_COPIES_PATTERN =
  /a deck can have any number of cards named/i;

/**
 * Pattern for cards with a specific copy limit override.
 * e.g. Seven Dwarves: "A deck can have up to seven cards named Seven Dwarves."
 */
const SPECIFIC_COPIES_PATTERN =
  /a deck can have up to (\w+) cards named/i;

const WORD_TO_NUMBER = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};

/**
 * Determine the maximum number of copies allowed for a card.
 *
 * Checks (in order):
 *   1. Basic lands → unlimited (Rule 100.2a / 903.5b)
 *   2. Oracle text says "any number" → unlimited (Rule 101.1)
 *   3. Oracle text says "up to N" → that specific number (Rule 101.1)
 *   4. Otherwise → format default (4 for constructed, 1 for commander)
 *
 * @param {object} card - Card object with oracle text
 * @param {object} formatRules - From getFormatRules()
 * @returns {number} Maximum copies allowed (Infinity for unlimited)
 */
export function getMaxCopies(card, formatRules) {
  // Basic lands are always unlimited
  if (isBasicLand(card)) return Infinity;

  const oracleText = card.oracleText ?? card.oracle_text ?? '';

  // "A deck can have any number of cards named ~"
  if (UNLIMITED_COPIES_PATTERN.test(oracleText)) {
    return Infinity;
  }

  // "A deck can have up to seven cards named ~"
  const specificMatch = oracleText.match(SPECIFIC_COPIES_PATTERN);
  if (specificMatch) {
    const word = specificMatch[1].toLowerCase();
    const num = WORD_TO_NUMBER[word] ?? parseInt(word, 10);
    if (num && !isNaN(num)) return num;
  }

  // Default: format's max copies (4 for constructed, 1 for commander)
  return formatRules.maxCopies;
}

/**
 * Check whether a card is exempt from copy limits entirely.
 *
 * @param {object} card
 * @returns {boolean}
 */
export function isExemptFromCopyLimit(card) {
  if (isBasicLand(card)) return true;
  const oracleText = card.oracleText ?? card.oracle_text ?? '';
  return UNLIMITED_COPIES_PATTERN.test(oracleText);
}

// ---------------------------------------------------------------------------
// Card legality checks
// ---------------------------------------------------------------------------

/**
 * Check if a card is a basic land (exempt from copy limits).
 *
 * Rule 100.2a: basic lands are exempt from the 4-of limit.
 * Rule 903.5b: basic lands are exempt from the singleton rule.
 *
 * @param {object} card
 * @returns {boolean}
 */
export function isBasicLand(card) {
  const typeLine = (card.typeLine ?? card.type_line ?? '').toLowerCase();
  if (typeLine.includes('basic') && typeLine.includes('land')) return true;
  // Also check by name for cards where type line might not be available
  return BASIC_LAND_NAMES.has(card.name);
}

/**
 * Check if a card is a land (any land, not just basic).
 * @param {object} card
 * @returns {boolean}
 */
export function isLand(card) {
  const typeLine = (card.typeLine ?? card.type_line ?? '').toLowerCase();
  return typeLine.includes('land');
}

/**
 * Check if a card is legal in a given format.
 *
 * Uses Scryfall's legalities data. A card is playable if its status
 * is 'legal' or 'restricted'.
 *
 * Rule 100.6: Tournament rules may limit use of some cards.
 * Rule 113.6n: Format legality is governed by Tournament Rules,
 * not overridable by card abilities.
 *
 * @param {object} card
 * @param {string} format
 * @returns {boolean}
 */
export function isLegalInFormat(card, format) {
  if (!format) return true;
  const legalities = card.legalities ?? {};
  const status = legalities[format.toLowerCase()];
  // If we don't have legality data, assume legal (Scryfall may not have it)
  if (!status) return true;
  return status === 'legal' || status === 'restricted';
}

/**
 * Check if a card's color identity fits within a set of allowed colors.
 *
 * Rule 903.4: Color identity = mana symbols in cost + rules text +
 * color indicator + back face + adventure characteristics.
 *
 * Rule 903.5c: Every color in the card's identity must be in the
 * commander's identity.
 *
 * We rely on Scryfall's `color_identity` field which already computes
 * this per Rule 903.4 (including back faces, adventure costs, etc.).
 *
 * @param {object} card
 * @param {string[]} allowedColors - The commander's/deck's color identity.
 * @returns {boolean}
 */
export function matchesColorIdentity(card, allowedColors) {
  if (!allowedColors || allowedColors.length === 0) {
    // Colorless commander: only colorless cards allowed (Rule 903.5c)
    const identity = card.colorIdentity ?? card.color_identity ?? [];
    return identity.length === 0;
  }

  const allowed = new Set(allowedColors.map((c) => c.toUpperCase()));
  const identity = card.colorIdentity ?? card.color_identity ?? [];

  // Rule 903.5c: every color in the card's identity must be in allowed
  return identity.every((c) => allowed.has(c.toUpperCase()));
}

/**
 * Check if a basic land is allowed under a commander's color identity.
 *
 * Rule 903.5d: A card with a basic land type may be included only if
 * each color of mana it could produce is in the commander's identity.
 *
 * @param {string} landName - e.g. "Plains", "Island"
 * @param {string[]} allowedColors - Commander's color identity
 * @returns {boolean}
 */
export function isBasicLandAllowed(landName, allowedColors) {
  if (!allowedColors || allowedColors.length === 0) {
    // Colorless identity: only Wastes allowed
    return landName === 'Wastes';
  }

  const allowed = new Set(allowedColors.map((c) => c.toUpperCase()));
  const basic = BASIC_LANDS[landName];

  if (!basic) {
    // Wastes is always allowed in any deck
    return landName === 'Wastes';
  }

  return allowed.has(basic.color);
}

// ---------------------------------------------------------------------------
// Deck validation
// ---------------------------------------------------------------------------

/**
 * Validate a complete deck against format rules.
 *
 * Returns an array of rule violations. An empty array means the deck is legal.
 *
 * @param {object} deck - { mainboard: Array<{name, quantity, ...}>, sideboard?, format, colors }
 * @param {string} format
 * @param {string[]} [commanderColors] - Commander's color identity (for commander/brawl)
 * @returns {Array<{rule: string, message: string, severity: 'error'|'warning'}>}
 */
export function validateDeck(deck, format, commanderColors = null) {
  const violations = [];
  const rules = getFormatRules(format);
  const mainboard = deck.mainboard ?? [];
  const sideboard = deck.sideboard ?? [];

  // Count total cards
  const totalMainboard = mainboard.reduce((s, c) => s + (c.quantity ?? 1), 0);
  const totalSideboard = sideboard.reduce((s, c) => s + (c.quantity ?? 1), 0);

  // Rule 100.2a / 903.5a: Deck size
  if (totalMainboard < rules.minDeckSize) {
    violations.push({
      rule: rules.singleton ? '903.5a' : '100.2a',
      message: `Deck has ${totalMainboard} cards but requires ${rules.singleton ? 'exactly' : 'at least'} ${rules.minDeckSize}.`,
      severity: 'error',
    });
  }

  if (rules.maxDeckSize && totalMainboard > rules.maxDeckSize) {
    violations.push({
      rule: '903.5a',
      message: `Deck has ${totalMainboard} cards but maximum is ${rules.maxDeckSize}.`,
      severity: 'error',
    });
  }

  // Rule 100.4a: Sideboard size
  if (totalSideboard > rules.sideboardSize) {
    violations.push({
      rule: rules.singleton ? '903.5e' : '100.4a',
      message: rules.sideboardSize === 0
        ? 'Commander decks cannot have a sideboard (Rule 903.5e).'
        : `Sideboard has ${totalSideboard} cards but maximum is ${rules.sideboardSize}.`,
      severity: 'error',
    });
  }

  // Rule 100.2a / 903.5b / 101.1: Copy limits
  // Build a map of name -> { count, card } for copy checking
  const nameData = new Map();
  for (const card of [...mainboard, ...sideboard]) {
    const name = card.name;
    const qty = card.quantity ?? 1;
    const existing = nameData.get(name);
    if (existing) {
      existing.count += qty;
    } else {
      nameData.set(name, { count: qty, card });
    }
  }

  for (const [name, { count, card }] of nameData) {
    // getMaxCopies checks: basic land → Infinity, oracle "any number" → Infinity,
    // oracle "up to N" → N, otherwise → format default (Rule 101.1)
    const maxAllowed = getMaxCopies(card, rules);
    if (maxAllowed === Infinity) continue; // Exempt from copy limits

    if (count > maxAllowed) {
      const isOracleOverride = maxAllowed !== rules.maxCopies;
      violations.push({
        rule: isOracleOverride ? '101.1' : (rules.singleton ? '903.5b' : '100.2a'),
        message: isOracleOverride
          ? `"${name}" has ${count} copies but its oracle text allows up to ${maxAllowed} (Rule 101.1).`
          : rules.singleton
            ? `"${name}" appears ${count} times but Commander is singleton (Rule 903.5b).`
            : `"${name}" has ${count} copies but maximum is ${maxAllowed} (Rule 100.2a).`,
        severity: 'error',
      });
    }
  }

  // Rule 903.5c / 903.5d: Color identity (commander formats only)
  if (commanderColors && (format === 'commander' || format === 'brawl')) {
    for (const card of mainboard) {
      if (isBasicLand(card)) {
        if (!isBasicLandAllowed(card.name, commanderColors)) {
          violations.push({
            rule: '903.5d',
            message: `"${card.name}" produces mana outside commander's color identity (Rule 903.5d).`,
            severity: 'error',
          });
        }
        continue;
      }

      if (!matchesColorIdentity(card, commanderColors)) {
        violations.push({
          rule: '903.5c',
          message: `"${card.name}" has colors outside commander's color identity (Rule 903.5c).`,
          severity: 'error',
        });
      }
    }
  }

  // Format legality check
  for (const card of mainboard) {
    if (isBasicLand(card)) continue; // Basic lands are always legal
    if (!isLegalInFormat(card, format)) {
      violations.push({
        rule: '100.6',
        message: `"${card.name}" is not legal in ${format} (Rule 100.6).`,
        severity: 'error',
      });
    }
  }

  return violations;
}

// ---------------------------------------------------------------------------
// Recommended land counts (strategic, not rules-mandated)
// ---------------------------------------------------------------------------

/**
 * Recommended land count based on format and strategy.
 *
 * These are strategic recommendations derived from competitive play,
 * not rules requirements. The rules do not mandate a minimum number
 * of lands.
 *
 * @param {string} format
 * @param {'aggro'|'midrange'|'control'|'combo'} [strategy='midrange']
 * @returns {number}
 */
export function recommendedLandCount(format, strategy = 'midrange') {
  const rules = getFormatRules(format);
  const deckSize = rules.maxDeckSize ?? rules.minDeckSize;

  if (format === 'commander' || format === 'brawl') {
    // Commander: typical is 35-38 out of 99 non-commander cards
    switch (strategy) {
      case 'aggro': return 34;
      case 'control': return 38;
      case 'combo': return 35;
      default: return 37; // midrange
    }
  }

  // 60-card formats: typical is 20-26
  switch (strategy) {
    case 'aggro': return 20;
    case 'control': return 26;
    case 'combo': return 22;
    default: return 24; // midrange
  }
}

// ---------------------------------------------------------------------------
// Mana curve recommendations (strategic)
// ---------------------------------------------------------------------------

/**
 * Recommended mana curve distribution (fraction of non-land cards).
 *
 * @param {string} format
 * @param {'aggro'|'midrange'|'control'} [strategy='midrange']
 * @returns {Record<number, number>} CMC bucket (0-6+) -> fraction
 */
export function recommendedCurve(format, strategy = 'midrange') {
  if (format === 'commander') {
    switch (strategy) {
      case 'aggro':
        return { 0: 0.02, 1: 0.10, 2: 0.22, 3: 0.22, 4: 0.18, 5: 0.14, 6: 0.12 };
      case 'control':
        return { 0: 0.02, 1: 0.06, 2: 0.16, 3: 0.20, 4: 0.22, 5: 0.18, 6: 0.16 };
      default: // midrange
        return { 0: 0.02, 1: 0.08, 2: 0.20, 3: 0.22, 4: 0.20, 5: 0.14, 6: 0.14 };
    }
  }

  // 60-card formats
  switch (strategy) {
    case 'aggro':
      return { 0: 0.03, 1: 0.20, 2: 0.30, 3: 0.25, 4: 0.12, 5: 0.07, 6: 0.03 };
    case 'control':
      return { 0: 0.02, 1: 0.06, 2: 0.20, 3: 0.24, 4: 0.22, 5: 0.14, 6: 0.12 };
    default: // midrange
      return { 0: 0.02, 1: 0.12, 2: 0.25, 3: 0.25, 4: 0.18, 5: 0.10, 6: 0.08 };
  }
}

export default {
  FORMAT_RULES,
  getFormatRules,
  BASIC_LANDS,
  BASIC_LAND_NAMES,
  COLOR_TO_BASIC,
  getMaxCopies,
  isExemptFromCopyLimit,
  isBasicLand,
  isLand,
  isLegalInFormat,
  matchesColorIdentity,
  isBasicLandAllowed,
  validateDeck,
  recommendedLandCount,
  recommendedCurve,
};
