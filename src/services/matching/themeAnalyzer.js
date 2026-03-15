/**
 * Theme / strategy classification for Magic: The Gathering cards.
 *
 * Each theme is defined by a set of keyword patterns and oracle text
 * regex patterns. Cards are classified by checking their keywords,
 * type line, and oracle text against these patterns.
 */

// ---------------------------------------------------------------------------
// Theme definitions
// ---------------------------------------------------------------------------

/**
 * @typedef {object} ThemeDef
 * @property {string} name - Machine-readable theme name.
 * @property {string} label - Human-readable display label.
 * @property {RegExp[]} oraclePatterns - Patterns to match against oracle text.
 * @property {string[]} keywords - Scryfall keywords that indicate this theme.
 * @property {RegExp[]} [typePatterns] - Patterns to match against the type line.
 */

/** @type {ThemeDef[]} */
const THEMES = [
  {
    name: 'lifegain',
    label: 'Lifegain',
    keywords: ['lifelink'],
    oraclePatterns: [
      /\bgain\b.*\blife\b/i,
      /\byou gain\b/i,
      /\blifelink\b/i,
      /\bwhenever you gain life\b/i,
    ],
    typePatterns: [],
  },
  {
    name: 'mill',
    label: 'Mill',
    keywords: ['mill'],
    oraclePatterns: [
      /\bmill\b/i,
      /\bput.*top.*into.*graveyard\b/i,
      /\bcards? from the top of.*library.*into.*graveyard\b/i,
    ],
    typePatterns: [],
  },
  {
    name: 'tokens',
    label: 'Tokens',
    keywords: [],
    oraclePatterns: [
      /\bcreate\b.*\btoken/i,
      /\bput\b.*\btoken/i,
      /\bfor each\b.*\btoken/i,
      /\btokens? you control\b/i,
    ],
    typePatterns: [],
  },
  {
    name: 'counters',
    label: '+1/+1 Counters',
    keywords: [],
    oraclePatterns: [
      /\+1\/\+1 counter/i,
      /\bput\b.*\bcounter\b.*\bon\b/i,
      /\bproliferate\b/i,
      /\benters.*with.*counter/i,
    ],
    typePatterns: [],
  },
  {
    name: 'ramp',
    label: 'Ramp',
    keywords: [],
    oraclePatterns: [
      /\bsearch your library for.*land/i,
      /\badd\b.*\{[WUBRGC]\}/i,
      /\badd\b.*\bmana\b/i,
      /\bput.*land.*onto the battlefield\b/i,
    ],
    typePatterns: [],
  },
  {
    name: 'removal',
    label: 'Removal',
    keywords: ['destroy'],
    oraclePatterns: [
      /\bdestroy target\b/i,
      /\bexile target\b/i,
      /\bdeals? \d+ damage to\b.*\b(creature|any target|planeswalker)\b/i,
      /\b-\d+\/-\d+ until end of turn\b/i,
      /\breturn target.*to.*owner's hand\b/i,
    ],
    typePatterns: [],
  },
  {
    name: 'draw',
    label: 'Card Draw',
    keywords: [],
    oraclePatterns: [
      /\bdraw\b.*\bcards?\b/i,
      /\byou may draw\b/i,
      /\bwhenever you draw\b/i,
      /\bscry\b/i,
    ],
    typePatterns: [],
  },
  {
    name: 'aggro',
    label: 'Aggro',
    keywords: ['haste', 'first strike', 'double strike', 'trample'],
    oraclePatterns: [
      /\bhaste\b/i,
      /\bfirst strike\b/i,
      /\bdouble strike\b/i,
      /\btrample\b/i,
      /\bcombat damage\b/i,
      /\battacks?\b.*\bget[s]? \+/i,
    ],
    typePatterns: [],
  },
  {
    name: 'control',
    label: 'Control',
    keywords: ['flash'],
    oraclePatterns: [
      /\bcounter target\b/i,
      /\btap target\b/i,
      /\bdoesn't untap\b/i,
      /\beach opponent.*discard/i,
      /\bboard wipe\b/i,
      /\bdestroy all\b/i,
    ],
    typePatterns: [],
  },
  {
    name: 'tribal',
    label: 'Tribal',
    keywords: [],
    oraclePatterns: [
      /\bother (elves?|goblins?|zombies?|vampires?|merfolk|humans?|dragons?|angels?|warriors?|wizards?|soldiers?|knights?|beasts?|elementals?|spirits?|demons?|dinosaurs?|pirates?|cats?|dogs?|rats?|slivers?)\b.*\bget\b/i,
      /\b(elf|goblin|zombie|vampire|merfolk|human|dragon|angel|warrior|wizard|soldier|knight|beast|elemental|spirit|demon|dinosaur|pirate|cat|dog|rat|sliver)\b.*\byou control\b/i,
      /\bchoose a creature type\b/i,
      /\bshares a creature type\b/i,
    ],
    typePatterns: [],
  },
  {
    name: 'graveyard',
    label: 'Graveyard',
    keywords: ['flashback', 'unearth', 'dredge', 'embalm', 'eternalize', 'disturb'],
    oraclePatterns: [
      /\bfrom.*graveyard\b/i,
      /\breturn.*from.*graveyard\b/i,
      /\bcards? in your graveyard\b/i,
      /\bflashback\b/i,
      /\bunearth\b/i,
      /\bdredge\b/i,
      /\bself-mill\b/i,
    ],
    typePatterns: [],
  },
  {
    name: 'artifacts',
    label: 'Artifacts',
    keywords: ['affinity'],
    oraclePatterns: [
      /\bartifacts? you control\b/i,
      /\bwhenever.*artifact.*enters\b/i,
      /\bsacrifice an artifact\b/i,
      /\baffinity for artifacts\b/i,
    ],
    typePatterns: [/\bartifact\b/i],
  },
  {
    name: 'enchantments',
    label: 'Enchantments',
    keywords: [],
    oraclePatterns: [
      /\benchantments? you control\b/i,
      /\bwhenever.*enchantment.*enters\b/i,
      /\bconstellation\b/i,
    ],
    typePatterns: [/\benchantment\b/i],
  },
  {
    name: 'lands-matter',
    label: 'Lands Matter',
    keywords: ['landfall'],
    oraclePatterns: [
      /\blandfall\b/i,
      /\bwhenever a land enters\b/i,
      /\bplay.*additional land\b/i,
      /\blands? you control\b/i,
    ],
    typePatterns: [],
  },
  {
    name: 'storm',
    label: 'Storm',
    keywords: ['storm'],
    oraclePatterns: [
      /\bstorm\b/i,
      /\bcast.*this turn\b/i,
      /\bfor each spell cast\b/i,
      /\bmagecraft\b/i,
      /\bcopy.*spell\b/i,
    ],
    typePatterns: [],
  },
  {
    name: 'voltron',
    label: 'Voltron',
    keywords: ['equip'],
    oraclePatterns: [
      /\bequip\b/i,
      /\bequipped creature\b/i,
      /\benchanted creature gets?\b/i,
      /\battach\b.*\bto\b/i,
      /\baura\b/i,
    ],
    typePatterns: [/\b(equipment|aura)\b/i],
  },
];

// ---------------------------------------------------------------------------
// Card classification
// ---------------------------------------------------------------------------

const classifyCache = new Map();

/**
 * Classify a single card into matching themes.
 *
 * Results are memoized by scryfallId / oracleId / name to avoid redundant
 * regex matching on repeated calls.
 *
 * @param {object} card - Card object with at least `oracleText`, `keywords`,
 *   and `typeLine` fields (as stored in the Scryfall cache / collection).
 * @returns {string[]} Array of matching theme names.
 */
export function classifyCard(card) {
  const key = card.scryfallId || card.oracleId || card.name;
  if (classifyCache.has(key)) return classifyCache.get(key);

  const oracleText = card.oracleText ?? card.oracle_text ?? '';
  const keywords = (card.keywords ?? []).map((k) => k.toLowerCase());
  const typeLine = card.typeLine ?? card.type_line ?? '';

  const matched = [];

  for (const theme of THEMES) {
    let hit = false;

    // Check keywords.
    if (!hit && theme.keywords.length > 0) {
      hit = theme.keywords.some((kw) => keywords.includes(kw.toLowerCase()));
    }

    // Check oracle text patterns.
    if (!hit && theme.oraclePatterns.length > 0) {
      hit = theme.oraclePatterns.some((pattern) => pattern.test(oracleText));
    }

    // Check type line patterns.
    if (!hit && theme.typePatterns && theme.typePatterns.length > 0) {
      hit = theme.typePatterns.some((pattern) => pattern.test(typeLine));
    }

    if (hit) {
      matched.push(theme.name);
    }
  }

  classifyCache.set(key, matched);
  return matched;
}

/**
 * Classify an entire collection and return a theme breakdown.
 *
 * @param {Array<object>} cards - Array of card objects.
 * @returns {Record<string, number>} Map of theme name -> count of cards matching.
 */
export function classifyCollection(cards) {
  const breakdown = {};

  // Initialize all themes to 0.
  for (const theme of THEMES) {
    breakdown[theme.name] = 0;
  }

  for (const card of cards) {
    const themes = classifyCard(card);
    for (const t of themes) {
      breakdown[t] = (breakdown[t] ?? 0) + 1;
    }
  }

  return breakdown;
}

/**
 * Suggest cards from the user's collection that match a given theme.
 *
 * @param {string} theme - Theme name (e.g., 'lifegain', 'tokens').
 * @param {Array<object>} collection - Array of card objects in the user's collection.
 * @returns {Array<object>} Cards matching the theme, sorted by CMC.
 */
export function suggestCardsForTheme(theme, collection) {
  const matching = collection.filter((card) => {
    const themes = classifyCard(card);
    return themes.includes(theme);
  });

  // Sort by converted mana cost for mana curve awareness.
  matching.sort((a, b) => (a.cmc ?? 0) - (b.cmc ?? 0));

  return matching;
}

// ---------------------------------------------------------------------------
// Auto deck builder
// ---------------------------------------------------------------------------

/**
 * Check if a card is legal in the given format.
 *
 * @param {object} card
 * @param {string} format - e.g. 'commander', 'standard', 'modern'.
 * @returns {boolean}
 */
function isLegalInFormat(card, format) {
  if (!format) return true;
  const legalities = card.legalities ?? {};
  const status = legalities[format.toLowerCase()];
  return status === 'legal' || status === 'restricted';
}

/**
 * Check if a card's color identity is within the allowed colors.
 *
 * @param {object} card
 * @param {string[]} colors - Allowed colors, e.g. ['W', 'U'].
 * @returns {boolean}
 */
function matchesColors(card, colors) {
  if (!colors || colors.length === 0) return true;

  const identity = card.colorIdentity ?? card.color_identity ?? [];
  // A card matches if ALL of its color identity colors are within the allowed set.
  return identity.every((c) => colors.includes(c));
}

/**
 * Check if a card is a basic land.
 */
function isBasicLand(card) {
  const typeLine = (card.typeLine ?? card.type_line ?? '').toLowerCase();
  return typeLine.includes('basic') && typeLine.includes('land');
}

/**
 * Check if a card is a land.
 */
function isLand(card) {
  const typeLine = (card.typeLine ?? card.type_line ?? '').toLowerCase();
  return typeLine.includes('land');
}

/**
 * Get the CMC bucket for mana curve purposes.
 */
function cmcBucket(cmc) {
  if (cmc <= 1) return 1;
  if (cmc <= 2) return 2;
  if (cmc <= 3) return 3;
  if (cmc <= 4) return 4;
  if (cmc <= 5) return 5;
  return 6; // 6+
}

/**
 * Auto-build a deck based on a theme, colors, format, and the user's collection.
 *
 * Strategy:
 *  1. Filter collection by theme + colors + format legality.
 *  2. Exclude basic lands from the non-land pool.
 *  3. Balance the mana curve (target distribution for non-land spells).
 *  4. Add appropriate land count.
 *  5. Return a structured deck object.
 *
 * @param {string} theme - Theme to build around.
 * @param {string[]} colors - Color identity constraint (e.g. ['G', 'W']).
 * @param {string} format - Format for legality checks (e.g. 'commander').
 * @param {Array<object>} collection - User's card collection.
 * @returns {{
 *   name: string,
 *   format: string,
 *   colors: string[],
 *   theme: string,
 *   mainboard: Array<{name: string, quantity: number, scryfallId: string, oracleId: string}>,
 *   sideboard: Array<{name: string, quantity: number, scryfallId: string, oracleId: string}>,
 *   landCount: number,
 *   nonLandCount: number,
 * }}
 */
export function buildDeckByTheme(theme, colors, format, collection) {
  const isCommander = format?.toLowerCase() === 'commander' || format?.toLowerCase() === 'edh';
  const deckSize = isCommander ? 100 : 60;
  const landCount = isCommander ? 37 : 24;
  const nonLandSlots = deckSize - landCount;
  const maxCopies = isCommander ? 1 : 4;

  // Target mana curve distribution (approximate % of non-land slots).
  const curveTargets = {
    1: Math.round(nonLandSlots * 0.10),  // 1-drops
    2: Math.round(nonLandSlots * 0.25),  // 2-drops
    3: Math.round(nonLandSlots * 0.25),  // 3-drops
    4: Math.round(nonLandSlots * 0.18),  // 4-drops
    5: Math.round(nonLandSlots * 0.12),  // 5-drops
    6: Math.round(nonLandSlots * 0.10),  // 6+ drops
  };

  // Filter eligible non-land cards.
  const eligible = collection.filter((card) => {
    if (isBasicLand(card)) return false;
    if (isLand(card)) return false;
    if (!isLegalInFormat(card, format)) return false;
    if (!matchesColors(card, colors)) return false;
    return true;
  });

  // Prioritize cards that match the theme, then allow off-theme cards as filler.
  const themeCards = [];
  const otherCards = [];

  for (const card of eligible) {
    const themes = classifyCard(card);
    if (themes.includes(theme)) {
      themeCards.push(card);
    } else {
      otherCards.push(card);
    }
  }

  // Sort each pool by CMC for curve-aware selection.
  themeCards.sort((a, b) => (a.cmc ?? 0) - (b.cmc ?? 0));
  otherCards.sort((a, b) => (a.cmc ?? 0) - (b.cmc ?? 0));

  // Pre-bucket cards by CMC for O(1) lookup per bucket.
  function buildCmcBuckets(pool) {
    const buckets = new Map();
    for (const card of pool) {
      const b = cmcBucket(card.cmc ?? 0);
      if (!buckets.has(b)) buckets.set(b, []);
      buckets.get(b).push(card);
    }
    return buckets;
  }

  const themeBuckets = buildCmcBuckets(themeCards);
  const otherBuckets = buildCmcBuckets(otherCards);

  // Build the non-land portion.
  const mainboard = [];
  const usedNames = new Set();
  const curveSlots = { ...curveTargets };

  /**
   * Try to add cards from a pre-filtered array into the mainboard.
   */
  function addFromPool(cards, count) {
    let added = 0;
    for (const card of cards) {
      if (added >= count || mainboard.length >= nonLandSlots) break;

      const name = card.name;
      if (isCommander && usedNames.has(name)) continue;

      const qty = Math.min(maxCopies, card.quantity ?? 1);
      const toAdd = Math.min(qty, count - added);

      if (toAdd > 0) {
        mainboard.push({
          name,
          quantity: toAdd,
          scryfallId: card.scryfallId ?? null,
          oracleId: card.oracleId ?? null,
          cmc: card.cmc ?? 0,
        });
        usedNames.add(name);
        added += toAdd;
      }
    }
    return added;
  }

  // First pass: add theme cards per CMC bucket.
  for (const [bucket, target] of Object.entries(curveSlots)) {
    const b = Number(bucket);
    const added = addFromPool(themeBuckets.get(b) || [], target);
    curveSlots[b] -= added;
  }

  // Second pass: fill remaining slots with other eligible cards per CMC bucket.
  for (const [bucket, remaining] of Object.entries(curveSlots)) {
    const b = Number(bucket);
    if (remaining <= 0) continue;
    const added = addFromPool(otherBuckets.get(b) || [], remaining);
    curveSlots[b] -= added;
  }

  // If we still have open slots, relax curve constraints and fill with
  // whatever is available.
  if (mainboard.length < nonLandSlots) {
    const allRemaining = [...themeCards, ...otherCards].filter(
      (c) => !usedNames.has(c.name),
    );

    for (const card of allRemaining) {
      if (mainboard.length >= nonLandSlots) break;
      const name = card.name;
      if (isCommander && usedNames.has(name)) continue;

      const qty = Math.min(maxCopies, card.quantity ?? 1);
      mainboard.push({
        name,
        quantity: qty,
        scryfallId: card.scryfallId ?? null,
        oracleId: card.oracleId ?? null,
        cmc: card.cmc ?? 0,
      });
      usedNames.add(name);
    }
  }

  // Add lands.
  // Find non-basic lands from the collection that match color + format.
  const collectionLands = collection.filter((card) => {
    if (isBasicLand(card)) return false;
    if (!isLand(card)) return false;
    if (!isLegalInFormat(card, format)) return false;
    if (!matchesColors(card, colors)) return false;
    return true;
  });

  let landsAdded = 0;

  // Add non-basic lands first.
  for (const land of collectionLands) {
    if (landsAdded >= landCount) break;
    const name = land.name;
    if (isCommander && usedNames.has(name)) continue;

    const qty = Math.min(isCommander ? 1 : 4, land.quantity ?? 1, landCount - landsAdded);
    mainboard.push({
      name,
      quantity: qty,
      scryfallId: land.scryfallId ?? null,
      oracleId: land.oracleId ?? null,
      cmc: 0,
    });
    usedNames.add(name);
    landsAdded += qty;
  }

  // Fill remaining land slots with basic lands distributed by color.
  if (landsAdded < landCount) {
    const basicLandMap = {
      W: 'Plains',
      U: 'Island',
      B: 'Swamp',
      R: 'Mountain',
      G: 'Forest',
    };

    const deckColors = colors && colors.length > 0 ? colors : ['W', 'U', 'B', 'R', 'G'];
    const remainingLands = landCount - landsAdded;
    const perColor = Math.floor(remainingLands / deckColors.length);
    let leftover = remainingLands - perColor * deckColors.length;

    for (const color of deckColors) {
      const basicName = basicLandMap[color];
      if (!basicName) continue;

      const qty = perColor + (leftover > 0 ? 1 : 0);
      if (leftover > 0) leftover--;

      if (qty > 0) {
        mainboard.push({
          name: basicName,
          quantity: qty,
          scryfallId: null,
          oracleId: null,
          cmc: 0,
        });
      }
    }
  }

  const themeDef = THEMES.find((t) => t.name === theme);
  const themeLabel = themeDef ? themeDef.label : theme;
  const colorStr = (colors ?? []).join('');

  return {
    name: `${themeLabel} (${colorStr || 'WUBRG'}) - Auto-built`,
    format: format ?? 'casual',
    colors: colors ?? [],
    theme,
    mainboard,
    sideboard: [],
    landCount,
    nonLandCount: mainboard.filter((c) => c.cmc > 0 || !isBasicLand(c)).length,
  };
}

/**
 * Get all available theme definitions.
 *
 * @returns {Array<{name: string, label: string}>}
 */
export function getThemes() {
  return THEMES.map(({ name, label }) => ({ name, label }));
}

export const THEME_NAMES = THEMES.map((t) => t.name);

export default classifyCard;
