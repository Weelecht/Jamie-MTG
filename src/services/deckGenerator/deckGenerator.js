/**
 * Core deck generator engine.
 *
 * Generates decks in three modes:
 *   - bestPossible:    Ideal deck using any cards (Scryfall + meta reference)
 *   - collectionOnly:  Best deck possible using only the user's collection
 *   - budgetSmart:     Start with ideal deck, swap expensive cards for budget alternatives
 *
 * The engine works top-down: start with what a real deck looks like
 * (archetype blueprint + meta frequency), then fill slots intelligently.
 *
 * All deck construction decisions are governed by the MTG Comprehensive
 * Rules (effective February 27, 2026) as encoded in rules.js.
 */

import { searchCards, getCardsByNames } from '../api/scryfall.js';
import { fetchArchetypeReference } from './archetypeFetcher.js';
import { getArchetypeById } from './archetypes.js';
import { rankCandidates } from './cardScorer.js';
import {
  getFormatRules,
  getMaxCopies,
  isBasicLand,
  isLand,
  isLegalInFormat,
  matchesColorIdentity,
  isBasicLandAllowed,
  validateDeck,
  BASIC_LAND_NAMES,
  COLOR_TO_BASIC,
} from './rules.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Build a reference map (lowercase name -> frequency entry) from a reference list.
 */
function buildReferenceMap(referenceList) {
  const map = new Map();
  for (const entry of referenceList) {
    map.set(entry.name.toLowerCase(), entry);
  }
  return map;
}

/**
 * Track mana curve of cards added so far.
 */
function buildCurveTracker() {
  const curve = {};
  return {
    get() { return { ...curve }; },
    add(cmc) {
      const bucket = Math.min(cmc ?? 0, 6);
      curve[bucket] = (curve[bucket] ?? 0) + 1;
    },
  };
}

/**
 * Get the USD price of a card.
 */
function getPrice(card) {
  return parseFloat(card.prices?.usd ?? card.price ?? 0) || 0;
}

/**
 * Check whether a candidate card passes all rules checks for this archetype.
 *
 * Enforces:
 *   Rule 100.2a / 903.5b: Copy limits (handled by usedNames + maxCopies)
 *   Rule 903.5c: Color identity must be within commander's identity
 *   Rule 903.5d: Basic land types restricted to commander's colors
 *   Rule 100.6:  Format legality (banned/restricted)
 *
 * @param {object} card
 * @param {object} archetype
 * @param {object} formatRules - From getFormatRules()
 * @returns {boolean}
 */
function passesRulesChecks(card, archetype, formatRules) {
  // Rule 100.6 / Tournament Rules: format legality
  if (!isLegalInFormat(card, archetype.format)) return false;

  // Rule 903.5c: color identity restriction
  if (!matchesColorIdentity(card, archetype.colors)) return false;

  return true;
}

// ---------------------------------------------------------------------------
// Slot filling
// ---------------------------------------------------------------------------

/**
 * Fill a single slot from a pool of candidate cards.
 *
 * Respects:
 *   Rule 100.2a: Max 4 copies in constructed (basic lands exempt)
 *   Rule 903.5b: Singleton in commander (basic lands exempt)
 *   Rule 903.5c: Color identity restriction
 *   Rule 100.6:  Format legality
 *
 * @param {object} slot - Slot definition { role, count, ... }
 * @param {Array<object>} candidates - Pool of cards to choose from
 * @param {object} context - Scoring context
 * @param {Set<string>} usedNames - Names already in the deck
 * @param {object} formatRules - From getFormatRules()
 * @param {object} archetype
 * @returns {Array<object>}
 */
function fillSlot(slot, candidates, context, usedNames, formatRules, archetype) {
  const ranked = rankCandidates(
    candidates.filter((c) => {
      if (usedNames.has(c.name?.toLowerCase())) return false;
      if (isLand(c) || isBasicLand(c)) return false;
      // Enforce comprehensive rules on every candidate
      if (!passesRulesChecks(c, archetype, formatRules)) return false;
      return true;
    }),
    { ...context, role: slot.role },
  );

  const picks = [];
  let remaining = slot.count;

  for (const { card } of ranked) {
    if (remaining <= 0) break;

    const name = card.name?.toLowerCase();
    if (usedNames.has(name)) continue;

    // Rule 100.2a / 903.5b / 101.1: per-card copy limit.
    // getMaxCopies checks oracle text for "a deck can have any number"
    // or "up to N" overrides before falling back to format default.
    const cardMax = getMaxCopies(card, formatRules);
    const qty = Math.min(
      cardMax === Infinity ? remaining : cardMax,
      remaining,
      card.collectionQuantity ?? (cardMax === Infinity ? remaining : cardMax),
    );
    if (qty <= 0) continue;

    picks.push({
      name: card.name,
      quantity: qty,
      scryfallId: card.scryfallId ?? null,
      oracleId: card.oracleId ?? null,
      cmc: card.cmc ?? 0,
      role: slot.role,
      price: getPrice(card),
      typeLine: card.typeLine ?? card.type_line ?? '',
      imageUris: card.imageUris ?? card.image_uris ?? null,
      colors: card.colors ?? [],
      colorIdentity: card.colorIdentity ?? card.color_identity ?? [],
      legalities: card.legalities ?? {},
    });

    usedNames.add(name);
    context.curveTracker.add(card.cmc ?? 0);
    context.deckSoFar.push(card);
    remaining -= qty;
  }

  return picks;
}

// ---------------------------------------------------------------------------
// Land generation
// ---------------------------------------------------------------------------

/**
 * Build the mana base for a deck.
 *
 * Enforces:
 *   Rule 903.5d: Basic land types must produce mana within commander's
 *                color identity.
 *   Rule 903.5c: Non-basic lands must have color identity within
 *                commander's identity.
 *   Rule 903.5b: Singleton for non-basic lands in commander.
 *   Rule 100.2a: Basic lands are unlimited (no copy restriction).
 */
async function buildLands(archetype, usedNames, formatRules, onProgress) {
  const { landCount, landConfig, colors } = archetype;
  const maxCopies = formatRules.maxCopies;
  const lands = [];
  let landsAdded = 0;

  // Fetch dual/utility lands from Scryfall
  if (landConfig?.dualQuery) {
    try {
      onProgress?.('Building mana base...');
      const result = await searchCards(landConfig.dualQuery, { page: 1, order: 'edhrec' });
      const duals = (result?.cards ?? []).filter((c) => {
        if (usedNames.has(c.name?.toLowerCase())) return false;
        // Rule 903.5c: non-basic land color identity check
        if (!matchesColorIdentity(c, colors)) return false;
        // Rule 100.6: format legality
        if (!isLegalInFormat(c, archetype.format)) return false;
        return true;
      });

      const maxDuals = landConfig.maxDuals ?? Math.floor(landCount * 0.5);
      for (const card of duals) {
        if (landsAdded >= maxDuals || landsAdded >= landCount) break;
        if (usedNames.has(card.name?.toLowerCase())) continue;

        // Rule 903.5b: singleton for non-basic lands in commander
        const qty = Math.min(maxCopies, landCount - landsAdded);
        lands.push({
          name: card.name,
          quantity: qty,
          scryfallId: card.scryfallId ?? null,
          oracleId: card.oracleId ?? null,
          cmc: 0,
          role: 'land',
          price: getPrice(card),
          typeLine: card.typeLine ?? card.type_line ?? '',
          imageUris: card.imageUris ?? card.image_uris ?? null,
          colors: [],
          colorIdentity: card.colorIdentity ?? card.color_identity ?? [],
          legalities: card.legalities ?? {},
        });
        usedNames.add(card.name?.toLowerCase());
        landsAdded += qty;
      }
    } catch (err) {
      console.warn('[deckGenerator] Land query failed:', err.message);
    }
  }

  // Fill remaining with basics.
  // Rule 903.5d: only basics whose mana color is in the commander's identity.
  // Rule 100.2a / 903.5b: basic lands are exempt from copy limits.
  if (landsAdded < landCount) {
    // Only use basic lands allowed by Rule 903.5d
    const allowedBasics = colors.length > 0
      ? colors.filter((c) => COLOR_TO_BASIC[c])
      : Object.keys(COLOR_TO_BASIC); // Fallback: all colors if none specified

    if (allowedBasics.length === 0) {
      // Colorless commander: Wastes only
      lands.push({
        name: 'Wastes',
        quantity: landCount - landsAdded,
        scryfallId: null, oracleId: null, cmc: 0,
        role: 'land', price: 0, typeLine: 'Basic Land',
        imageUris: null, colors: [], colorIdentity: [],
      });
    } else {
      const remaining = landCount - landsAdded;
      const perColor = Math.floor(remaining / allowedBasics.length);
      let leftover = remaining - perColor * allowedBasics.length;

      for (const color of allowedBasics) {
        const name = COLOR_TO_BASIC[color];
        if (!name) continue;
        const qty = perColor + (leftover > 0 ? 1 : 0);
        if (leftover > 0) leftover--;
        if (qty > 0) {
          lands.push({
            name,
            quantity: qty,
            scryfallId: null, oracleId: null, cmc: 0,
            role: 'land', price: 0,
            typeLine: 'Basic Land',
            imageUris: null, colors: [], colorIdentity: [color],
          });
        }
      }
    }
  }

  return lands;
}

// ---------------------------------------------------------------------------
// Mode: Best Possible
// ---------------------------------------------------------------------------

async function generateBestPossible(archetype, referenceMap, formatRules, onProgress) {
  const usedNames = new Set();
  const curveTracker = buildCurveTracker();
  const deckSoFar = [];
  const mainboard = [];

  // Sort slots by priority (most important roles first)
  const sortedSlots = [...archetype.slots].sort((a, b) => a.priority - b.priority);

  for (const slot of sortedSlots) {
    onProgress?.(`Finding cards for ${slot.role}...`);

    let candidates = [];

    // First: resolve reference list cards (real meta data)
    if (referenceMap.size > 0) {
      const refNames = Array.from(referenceMap.keys());
      try {
        const { found } = await getCardsByNames(
          refNames.slice(0, 75).map((n) => referenceMap.get(n).name),
        );
        candidates.push(...found);
      } catch {
        // Fall through to Scryfall query
      }
    }

    // Second: Scryfall query for the slot's role
    if (slot.scryfallQuery) {
      try {
        const result = await searchCards(slot.scryfallQuery, { page: 1, order: 'edhrec' });
        const existingNames = new Set(candidates.map((c) => c.name?.toLowerCase()));
        const newCards = (result?.cards ?? []).filter(
          (c) => !existingNames.has(c.name?.toLowerCase()),
        );
        candidates.push(...newCards);
      } catch (err) {
        console.warn(`[deckGenerator] Slot query failed for ${slot.role}:`, err.message);
      }
    }

    const context = {
      referenceMap,
      currentCurve: curveTracker.get(),
      deckSoFar,
      deckSize: archetype.deckSize,
      landCount: archetype.landCount,
      curveTracker,
      budgetMode: false,
    };

    const picks = fillSlot(slot, candidates, context, usedNames, formatRules, archetype);
    mainboard.push(...picks);
  }

  // Add lands (rules-compliant mana base)
  const lands = await buildLands(archetype, usedNames, formatRules, onProgress);
  mainboard.push(...lands);

  return mainboard;
}

// ---------------------------------------------------------------------------
// Mode: Collection Only
// ---------------------------------------------------------------------------

async function generateCollectionOnly(archetype, referenceMap, collection, formatRules, onProgress) {
  const usedNames = new Set();
  const curveTracker = buildCurveTracker();
  const deckSoFar = [];
  const mainboard = [];
  const unfillableSlots = [];

  // Annotate collection cards with their available quantity
  const collectionCards = collection.map((c) => ({
    ...c,
    collectionQuantity: c.quantity ?? 1,
  }));

  // Pre-filter to eligible cards using comprehensive rules
  const eligible = collectionCards.filter((card) => {
    if (isBasicLand(card)) return false;
    if (isLand(card)) return false;
    // Rule 100.6: format legality
    if (!isLegalInFormat(card, archetype.format)) return false;
    // Rule 903.5c: color identity
    if (!matchesColorIdentity(card, archetype.colors)) return false;
    return true;
  });

  const sortedSlots = [...archetype.slots].sort((a, b) => a.priority - b.priority);

  for (const slot of sortedSlots) {
    onProgress?.(`Finding ${slot.role} cards from collection...`);

    const context = {
      referenceMap,
      currentCurve: curveTracker.get(),
      deckSoFar,
      deckSize: archetype.deckSize,
      landCount: archetype.landCount,
      curveTracker,
      budgetMode: false,
    };

    const picks = fillSlot(slot, eligible, context, usedNames, formatRules, archetype);
    mainboard.push(...picks);

    const filledCount = picks.reduce((s, p) => s + p.quantity, 0);
    if (filledCount < slot.count) {
      unfillableSlots.push({
        role: slot.role,
        needed: slot.count,
        filled: filledCount,
        missing: slot.count - filledCount,
      });
    }
  }

  // Add lands from collection (respecting Rules 903.5c, 903.5d)
  const collectionLands = collectionCards.filter((card) => {
    if (isBasicLand(card)) return false;
    if (!isLand(card)) return false;
    // Rule 903.5c: color identity for non-basic lands
    return matchesColorIdentity(card, archetype.colors);
  });

  let landsAdded = 0;
  for (const land of collectionLands) {
    if (landsAdded >= archetype.landCount) break;
    if (usedNames.has(land.name?.toLowerCase())) continue;

    // Rule 903.5b: singleton for non-basics in commander
    const qty = Math.min(formatRules.maxCopies, land.quantity ?? 1, archetype.landCount - landsAdded);
    mainboard.push({
      name: land.name,
      quantity: qty,
      scryfallId: land.scryfallId ?? null,
      oracleId: land.oracleId ?? null,
      cmc: 0,
      role: 'land',
      price: getPrice(land),
      typeLine: land.typeLine ?? land.type_line ?? '',
      imageUris: land.imageUris ?? land.image_uris ?? null,
      colors: [],
      colorIdentity: land.colorIdentity ?? land.color_identity ?? [],
    });
    usedNames.add(land.name?.toLowerCase());
    landsAdded += qty;
  }

  // Fill remaining lands with basics (Rule 903.5d enforced)
  if (landsAdded < archetype.landCount) {
    const allowedBasics = archetype.colors.length > 0
      ? archetype.colors.filter((c) => COLOR_TO_BASIC[c])
      : Object.keys(COLOR_TO_BASIC);

    const remaining = archetype.landCount - landsAdded;
    const perColor = Math.floor(remaining / Math.max(allowedBasics.length, 1));
    let leftover = remaining - perColor * allowedBasics.length;

    for (const color of allowedBasics) {
      const name = COLOR_TO_BASIC[color];
      if (!name) continue;
      const qty = perColor + (leftover > 0 ? 1 : 0);
      if (leftover > 0) leftover--;
      if (qty > 0) {
        mainboard.push({
          name, quantity: qty, scryfallId: null, oracleId: null, cmc: 0,
          role: 'land', price: 0, typeLine: 'Basic Land', imageUris: null,
          colors: [], colorIdentity: [color],
        });
      }
    }
  }

  return { mainboard, unfillableSlots };
}

// ---------------------------------------------------------------------------
// Mode: Budget Smart
// ---------------------------------------------------------------------------

async function generateBudgetSmart(archetype, referenceMap, collection, formatRules, onProgress, budgetThreshold = 5) {
  // Step 1: Generate the best possible deck
  onProgress?.('Building ideal deck...');
  const idealDeck = await generateBestPossible(archetype, referenceMap, formatRules, onProgress);

  // Step 2: Build a collection lookup
  const collectionByName = new Map();
  for (const card of collection) {
    collectionByName.set(card.name?.toLowerCase(), card);
  }

  const budgetDeck = [];
  const substitutions = [];
  const usedNames = new Set();
  const curveTracker = buildCurveTracker();
  const deckSoFar = [];

  for (const card of idealDeck) {
    // Lands pass through unchanged
    if (card.role === 'land') {
      budgetDeck.push(card);
      continue;
    }

    const owned = collectionByName.get(card.name?.toLowerCase());
    const price = card.price ?? 0;

    // Keep the card if: user owns it, OR it's cheap enough
    if (owned || price <= budgetThreshold) {
      budgetDeck.push({
        ...card,
        owned: !!owned,
        originalPrice: price,
      });
      usedNames.add(card.name?.toLowerCase());
      curveTracker.add(card.cmc);
      deckSoFar.push(card);
      continue;
    }

    // Card is expensive and not owned -- find a budget replacement
    onProgress?.(`Finding budget alternative for ${card.name}...`);

    let replacement = null;

    // Try Scryfall search for cheaper alternatives in the same role
    const slot = archetype.slots.find((s) => s.role === card.role);
    if (slot?.scryfallQuery) {
      try {
        const priceQuery = `${slot.scryfallQuery} usd<${budgetThreshold}`;
        const result = await searchCards(priceQuery, { page: 1, order: 'edhrec' });
        const candidates = (result?.cards ?? []).filter((c) => {
          if (usedNames.has(c.name?.toLowerCase())) return false;
          if (isLand(c) || isBasicLand(c)) return false;
          // Enforce rules on replacements too
          if (!passesRulesChecks(c, archetype, formatRules)) return false;
          return true;
        });

        if (candidates.length > 0) {
          const ranked = rankCandidates(candidates, {
            role: card.role,
            referenceMap,
            currentCurve: curveTracker.get(),
            deckSoFar,
            deckSize: archetype.deckSize,
            landCount: archetype.landCount,
            curveTracker,
            budgetMode: true,
            budgetThreshold,
          });

          if (ranked.length > 0) {
            replacement = ranked[0].card;
          }
        }
      } catch {
        // Fall through
      }
    }

    // Also check if the user owns anything that fits the role
    if (!replacement) {
      const ownedAlternatives = collection.filter((c) => {
        if (usedNames.has(c.name?.toLowerCase())) return false;
        if (isLand(c) || isBasicLand(c)) return false;
        // Rule 903.5c + 100.6: must pass rules checks
        if (!passesRulesChecks(c, archetype, formatRules)) return false;
        return true;
      });

      if (ownedAlternatives.length > 0) {
        const ranked = rankCandidates(ownedAlternatives, {
          role: card.role,
          referenceMap,
          currentCurve: curveTracker.get(),
          deckSoFar,
          deckSize: archetype.deckSize,
          landCount: archetype.landCount,
          curveTracker,
          budgetMode: false,
        });

        if (ranked.length > 0 && ranked[0].score > 30) {
          replacement = ranked[0].card;
        }
      }
    }

    if (replacement) {
      const replacementEntry = {
        name: replacement.name,
        quantity: card.quantity,
        scryfallId: replacement.scryfallId ?? null,
        oracleId: replacement.oracleId ?? null,
        cmc: replacement.cmc ?? 0,
        role: card.role,
        price: getPrice(replacement),
        typeLine: replacement.typeLine ?? replacement.type_line ?? '',
        imageUris: replacement.imageUris ?? replacement.image_uris ?? null,
        colors: replacement.colors ?? [],
        colorIdentity: replacement.colorIdentity ?? replacement.color_identity ?? [],
        isSubstitute: true,
        owned: !!collectionByName.get(replacement.name?.toLowerCase()),
      };

      budgetDeck.push(replacementEntry);
      usedNames.add(replacement.name?.toLowerCase());
      curveTracker.add(replacement.cmc ?? 0);
      deckSoFar.push(replacement);

      substitutions.push({
        original: { name: card.name, price: card.price, role: card.role },
        replacement: { name: replacement.name, price: getPrice(replacement), owned: replacementEntry.owned },
        savings: card.price - getPrice(replacement),
      });
    } else {
      // No replacement found -- keep the original
      budgetDeck.push({ ...card, originalPrice: price });
      usedNames.add(card.name?.toLowerCase());
      curveTracker.add(card.cmc);
      deckSoFar.push(card);
    }
  }

  return { mainboard: budgetDeck, substitutions };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Generate a deck for a given archetype and mode.
 *
 * Every generated deck is validated against the MTG Comprehensive Rules
 * before being returned. Validation covers:
 *   - Deck size (Rule 100.2a, 903.5a)
 *   - Copy limits / singleton (Rule 100.2a, 903.5b)
 *   - Color identity (Rule 903.5c, 903.5d)
 *   - Format legality (Rule 100.6)
 *   - Sideboard constraints (Rule 100.4a, 903.5e)
 *
 * @param {string} archetypeId - ID from the archetype registry
 * @param {'bestPossible'|'collectionOnly'|'budgetSmart'} mode
 * @param {object} options
 * @param {Array<object>} [options.collection=[]] - User's card collection
 * @param {number} [options.budgetThreshold=5] - USD price cap for budget mode
 * @param {function} [options.onProgress] - Progress callback (message: string)
 * @returns {Promise<{
 *   deck: object,
 *   meta: object,
 *   validation: Array<{rule: string, message: string, severity: string}>,
 * }>}
 */
export async function generateDeck(archetypeId, mode, options = {}) {
  const {
    collection = [],
    budgetThreshold = 5,
    onProgress = () => {},
  } = options;

  const archetype = getArchetypeById(archetypeId);
  if (!archetype) {
    throw new Error(`Unknown archetype: ${archetypeId}`);
  }

  // Load format rules from the comprehensive rules module
  const formatRules = getFormatRules(archetype.format);

  // Fetch meta reference data
  onProgress('Analyzing meta decklists...');
  let referenceMap = new Map();
  let referenceCount = 0;

  try {
    const ref = await fetchArchetypeReference(archetype, { onProgress });
    if (ref.referenceList?.length > 0) {
      referenceMap = buildReferenceMap(ref.referenceList);
      referenceCount = ref.deckCount;
    }
  } catch (err) {
    console.warn('[deckGenerator] Reference fetch failed, proceeding without:', err.message);
  }

  // Generate based on mode
  let mainboard;
  let substitutions = [];
  let unfillableSlots = [];

  switch (mode) {
    case 'bestPossible': {
      onProgress('Generating ideal deck...');
      mainboard = await generateBestPossible(archetype, referenceMap, formatRules, onProgress);
      break;
    }

    case 'collectionOnly': {
      onProgress('Building from your collection...');
      const result = await generateCollectionOnly(archetype, referenceMap, collection, formatRules, onProgress);
      mainboard = result.mainboard;
      unfillableSlots = result.unfillableSlots;
      break;
    }

    case 'budgetSmart': {
      onProgress('Building budget-optimized deck...');
      const result = await generateBudgetSmart(
        archetype, referenceMap, collection, formatRules, onProgress, budgetThreshold,
      );
      mainboard = result.mainboard;
      substitutions = result.substitutions;
      break;
    }

    default:
      throw new Error(`Unknown generation mode: ${mode}`);
  }

  // Rule 903.5e: Commander decks have no sideboard
  const sideboard = formatRules.sideboardSize > 0 ? [] : [];

  onProgress('Validating deck against rules...');

  // Validate the generated deck against comprehensive rules
  const deckObj = { mainboard, sideboard, format: archetype.format, colors: archetype.colors };
  const commanderColors = (archetype.format === 'commander' || archetype.format === 'brawl')
    ? archetype.colors
    : null;
  const validation = validateDeck(deckObj, archetype.format, commanderColors);

  onProgress('Done!');

  // Calculate stats
  const nonLandCards = mainboard.filter((c) => c.role !== 'land');
  const landCards = mainboard.filter((c) => c.role === 'land');
  const totalCost = mainboard.reduce((sum, c) => sum + (c.price ?? 0) * (c.quantity ?? 1), 0);
  const ownedCount = mainboard.filter((c) => c.owned).reduce((s, c) => s + (c.quantity ?? 1), 0);

  return {
    deck: {
      name: `${archetype.name} - ${mode === 'bestPossible' ? 'Best' : mode === 'collectionOnly' ? 'Collection' : 'Budget'}`,
      format: archetype.format,
      colors: archetype.colors,
      archetype: archetype.id,
      strategy: archetype.strategy,
      mainboard,
      sideboard,
      landCount: landCards.reduce((s, c) => s + (c.quantity ?? 1), 0),
      nonLandCount: nonLandCards.reduce((s, c) => s + (c.quantity ?? 1), 0),
      startingLife: formatRules.startingLife,
    },
    meta: {
      mode,
      archetypeId,
      archetypeName: archetype.name,
      referenceCount,
      substitutions,
      unfillableSlots,
      totalCost: Math.round(totalCost * 100) / 100,
      ownedCount,
      totalCards: mainboard.reduce((s, c) => s + (c.quantity ?? 1), 0),
      formatRules: {
        minDeckSize: formatRules.minDeckSize,
        maxDeckSize: formatRules.maxDeckSize,
        maxCopies: formatRules.maxCopies,
        singleton: formatRules.singleton,
        startingLife: formatRules.startingLife,
      },
    },
    validation,
  };
}

// ---------------------------------------------------------------------------
// Build Around a Card
// ---------------------------------------------------------------------------

/**
 * Analyze a card's oracle text and keywords to determine what themes/roles
 * it serves, then dynamically create an archetype blueprint tailored to it.
 *
 * This lets the user pick ANY card and get a deck built around it,
 * without needing a pre-defined archetype in the registry.
 */
function analyzeCardForArchetype(card, format) {
  const oracleText = (card.oracleText ?? card.oracle_text ?? '').toLowerCase();
  const keywords = (card.keywords ?? []).map((k) => k.toLowerCase());
  const typeLine = (card.typeLine ?? card.type_line ?? '').toLowerCase();
  const colors = card.colorIdentity ?? card.color_identity ?? card.colors ?? [];
  const cmc = card.cmc ?? 0;
  const formatRules = getFormatRules(format);
  const isCmd = format === 'commander';
  const deckSize = formatRules.maxDeckSize ?? formatRules.minDeckSize;
  const landCount = isCmd ? 37 : 24;
  const nonLandSlots = deckSize - landCount - 1; // -1 for the build-around card itself

  const cf = isCmd
    ? `id<=${(colors.length > 0 ? colors : ['c']).join('').toLowerCase()}`
    : `c<=${(colors.length > 0 ? colors : ['c']).join('').toLowerCase()}`;
  const fmtFilter = `f:${format}`;

  // Detect what the card does to figure out what to surround it with
  const slots = [];
  let strategy = `Build around ${card.name}.`;

  // ---- Detect primary theme ----
  if (/whenever you gain life/i.test(oracleText) || /lifelink/i.test(oracleText)) {
    strategy = `${card.name} rewards life gain. Pack the deck with lifelink creatures and life-gain triggers to maximize its payoff.`;
    slots.push({ role: 'enabler', count: Math.round(nonLandSlots * 0.35), scryfallQuery: `${cf} ${fmtFilter} (o:lifelink OR o:"you gain" o:"life") t:creature`, priority: 1 });
    slots.push({ role: 'payoff', count: Math.round(nonLandSlots * 0.15), scryfallQuery: `${cf} ${fmtFilter} o:"whenever you gain life"`, priority: 2 });
  } else if (/create.*token/i.test(oracleText) || /tokens? you control/i.test(oracleText)) {
    strategy = `${card.name} synergizes with tokens. Flood the board with token generators and anthem effects.`;
    slots.push({ role: 'enabler', count: Math.round(nonLandSlots * 0.35), scryfallQuery: `${cf} ${fmtFilter} o:"create" o:"token"`, priority: 1 });
    slots.push({ role: 'payoff', count: Math.round(nonLandSlots * 0.15), scryfallQuery: `${cf} ${fmtFilter} (o:"tokens you control" OR o:"creatures you control get")`, priority: 2 });
  } else if (/counter target/i.test(oracleText) || /destroy all/i.test(oracleText) || /exile all/i.test(oracleText)) {
    strategy = `${card.name} is a control piece. Support it with countermagic, removal, card draw, and powerful finishers.`;
    slots.push({ role: 'removal', count: Math.round(nonLandSlots * 0.25), scryfallQuery: `${cf} ${fmtFilter} t:instant (o:"counter target" OR o:"exile target")`, priority: 1 });
    slots.push({ role: 'sweeper', count: Math.round(nonLandSlots * 0.08), scryfallQuery: `${cf} ${fmtFilter} (o:"destroy all" OR o:"exile all" OR o:"damage to each creature")`, priority: 1 });
    slots.push({ role: 'draw', count: Math.round(nonLandSlots * 0.15), scryfallQuery: `${cf} ${fmtFilter} o:"draw" -t:land`, priority: 2 });
    slots.push({ role: 'finisher', count: Math.round(nonLandSlots * 0.10), scryfallQuery: `${cf} ${fmtFilter} cmc>=4 (t:creature OR t:planeswalker) pow>=3`, priority: 4 });
  } else if (/mill/i.test(oracleText) || /cards? from the top.*graveyard/i.test(oracleText)) {
    strategy = `${card.name} enables mill. Fill the deck with mill effects and self-fueling draw to empty the opponent's library.`;
    slots.push({ role: 'enabler', count: Math.round(nonLandSlots * 0.30), scryfallQuery: `${cf} ${fmtFilter} o:mill`, priority: 1 });
    slots.push({ role: 'payoff', count: Math.round(nonLandSlots * 0.15), scryfallQuery: `${cf} ${fmtFilter} (o:"cards in" o:"graveyard" OR o:mill)`, priority: 2 });
  } else if (/whenever.*dies/i.test(oracleText) || /sacrifice/i.test(oracleText)) {
    strategy = `${card.name} profits from sacrifice. Pair it with expendable creatures, token generators, and death triggers.`;
    slots.push({ role: 'enabler', count: Math.round(nonLandSlots * 0.30), scryfallQuery: `${cf} ${fmtFilter} (o:"sacrifice" OR o:"create" o:"token")`, priority: 1 });
    slots.push({ role: 'payoff', count: Math.round(nonLandSlots * 0.15), scryfallQuery: `${cf} ${fmtFilter} (o:"whenever" o:"dies" OR o:"whenever you sacrifice")`, priority: 2 });
  } else if (/prowess/i.test(oracleText) || /whenever you cast.*instant or sorcery/i.test(oracleText) || /magecraft/i.test(oracleText)) {
    strategy = `${card.name} rewards spellcasting. Load up on cheap instants, sorceries, and cantrips to trigger it repeatedly.`;
    slots.push({ role: 'enabler', count: Math.round(nonLandSlots * 0.40), scryfallQuery: `${cf} ${fmtFilter} (t:instant OR t:sorcery) cmc<=2 (o:draw OR o:scry OR o:damage)`, priority: 1 });
    slots.push({ role: 'payoff', count: Math.round(nonLandSlots * 0.10), scryfallQuery: `${cf} ${fmtFilter} t:creature (o:prowess OR o:"whenever you cast" o:"instant or sorcery")`, priority: 2 });
  } else if (/from.*graveyard/i.test(oracleText) || /flashback/i.test(oracleText) || /unearth/i.test(oracleText)) {
    strategy = `${card.name} interacts with the graveyard. Fill the yard fast and recur value from it.`;
    slots.push({ role: 'enabler', count: Math.round(nonLandSlots * 0.30), scryfallQuery: `${cf} ${fmtFilter} (o:"into your graveyard" OR o:mill OR o:"discard")`, priority: 1 });
    slots.push({ role: 'payoff', count: Math.round(nonLandSlots * 0.15), scryfallQuery: `${cf} ${fmtFilter} (o:"from your graveyard" OR o:flashback OR o:unearth)`, priority: 2 });
  } else if (/\+1\/\+1 counter/i.test(oracleText) || /proliferate/i.test(oracleText)) {
    strategy = `${card.name} works with +1/+1 counters. Stack counters and proliferate to grow threats out of control.`;
    slots.push({ role: 'enabler', count: Math.round(nonLandSlots * 0.30), scryfallQuery: `${cf} ${fmtFilter} o:"+1/+1 counter"`, priority: 1 });
    slots.push({ role: 'payoff', count: Math.round(nonLandSlots * 0.15), scryfallQuery: `${cf} ${fmtFilter} (o:proliferate OR o:"enters with" o:"counter")`, priority: 2 });
  } else if (typeLine.includes('creature') && cmc <= 3 && (keywords.includes('haste') || keywords.includes('first strike') || keywords.includes('trample'))) {
    strategy = `${card.name} is an aggressive threat. Surround it with fast creatures and direct damage to close games quickly.`;
    slots.push({ role: 'enabler', count: Math.round(nonLandSlots * 0.35), scryfallQuery: `${cf} ${fmtFilter} t:creature cmc<=3 pow>=2`, priority: 1 });
    slots.push({ role: 'payoff', count: Math.round(nonLandSlots * 0.15), scryfallQuery: `${cf} ${fmtFilter} (t:instant OR t:sorcery) o:/deals? \\d+ damage/`, priority: 2 });
  } else if (/equip/i.test(oracleText) || /equipped creature/i.test(oracleText) || /enchanted creature/i.test(oracleText) || typeLine.includes('equipment') || typeLine.includes('aura')) {
    strategy = `${card.name} enhances other creatures. Build a voltron-style deck with equipment, auras, and resilient threats.`;
    slots.push({ role: 'enabler', count: Math.round(nonLandSlots * 0.25), scryfallQuery: `${cf} ${fmtFilter} (t:equipment OR t:aura) cmc<=3`, priority: 1 });
    slots.push({ role: 'payoff', count: Math.round(nonLandSlots * 0.20), scryfallQuery: `${cf} ${fmtFilter} t:creature (o:hexproof OR o:trample OR o:"double strike")`, priority: 2 });
  } else {
    // Generic: look at what the card does and build support for it
    strategy = `Build a deck that maximizes ${card.name}'s strengths within its color identity.`;
    if (typeLine.includes('creature')) {
      slots.push({ role: 'enabler', count: Math.round(nonLandSlots * 0.30), scryfallQuery: `${cf} ${fmtFilter} t:creature cmc<=4`, priority: 1 });
    } else {
      slots.push({ role: 'enabler', count: Math.round(nonLandSlots * 0.25), scryfallQuery: `${cf} ${fmtFilter} (t:instant OR t:sorcery) cmc<=3`, priority: 1 });
    }
    slots.push({ role: 'payoff', count: Math.round(nonLandSlots * 0.15), scryfallQuery: `${cf} ${fmtFilter} t:creature cmc>=3 pow>=3`, priority: 2 });
  }

  // Always add removal, draw, and ramp unless already covered
  const coveredRoles = new Set(slots.map((s) => s.role));
  const filledSlots = slots.reduce((s, sl) => s + sl.count, 0);
  let remaining = nonLandSlots - filledSlots;

  if (!coveredRoles.has('removal')) {
    const count = Math.min(Math.round(nonLandSlots * 0.12), remaining);
    slots.push({ role: 'removal', count, scryfallQuery: `${cf} ${fmtFilter} (o:"destroy target" OR o:"exile target" OR o:/deals? \\d+ damage to/)`, priority: 3 });
    remaining -= count;
  }
  if (!coveredRoles.has('draw')) {
    const count = Math.min(Math.round(nonLandSlots * 0.10), remaining);
    slots.push({ role: 'draw', count, scryfallQuery: `${cf} ${fmtFilter} o:"draw" -t:land`, priority: 4 });
    remaining -= count;
  }
  if (isCmd && !coveredRoles.has('ramp')) {
    const count = Math.min(Math.round(nonLandSlots * 0.10), remaining);
    slots.push({ role: 'ramp', count, scryfallQuery: `${cf} ${fmtFilter} (o:"add" o:"mana" OR o:"search your library for" o:"land")`, priority: 4 });
    remaining -= count;
  }
  if (remaining > 0) {
    slots.push({ role: 'flex', count: remaining, priority: 6 });
  }

  return {
    id: `build-around-${card.scryfallId ?? card.name}`,
    name: `${card.name} Deck`,
    colors,
    format,
    strategy,
    deckSize,
    landCount,
    slots,
    landConfig: {
      dualQuery: `${cf} ${fmtFilter} t:land -t:basic`,
      maxDuals: Math.floor(landCount * 0.5),
    },
    buildAroundCard: card,
  };
}

/**
 * Generate a deck built around a specific card.
 *
 * The card can be anything — a card the user owns, or any card from
 * Scryfall. The engine analyzes the card's oracle text, keywords, type,
 * and color identity to dynamically construct an archetype blueprint,
 * then runs the standard generation pipeline.
 *
 * For Commander, the build-around card is treated as the commander
 * (Rule 903.3: must be legendary creature, Vehicle, or Spacecraft).
 *
 * @param {object} card - Full card object (from Scryfall or collection)
 * @param {string} format - 'standard', 'modern', 'commander', etc.
 * @param {'bestPossible'|'collectionOnly'|'budgetSmart'} mode
 * @param {object} options - Same options as generateDeck()
 * @returns {Promise<object>} Same shape as generateDeck() return value
 */
export async function generateAroundCard(card, format, mode, options = {}) {
  const {
    collection = [],
    budgetThreshold = 5,
    onProgress = () => {},
  } = options;

  if (!card || !card.name) {
    throw new Error('A card must be provided to build around.');
  }

  onProgress(`Analyzing ${card.name}...`);

  // Dynamically build an archetype from the card's characteristics
  const archetype = analyzeCardForArchetype(card, format);
  const formatRules = getFormatRules(format);

  // Fetch meta reference (uses archetype's colors + format for searching)
  onProgress('Searching for similar meta decks...');
  let referenceMap = new Map();
  let referenceCount = 0;

  try {
    const ref = await fetchArchetypeReference(archetype, { onProgress });
    if (ref.referenceList?.length > 0) {
      referenceMap = buildReferenceMap(ref.referenceList);
      referenceCount = ref.deckCount;
    }
  } catch (err) {
    console.warn('[deckGenerator] Reference fetch failed:', err.message);
  }

  // Generate based on mode
  let mainboard;
  let substitutions = [];
  let unfillableSlots = [];

  switch (mode) {
    case 'bestPossible': {
      onProgress('Generating ideal deck...');
      mainboard = await generateBestPossible(archetype, referenceMap, formatRules, onProgress);
      break;
    }
    case 'collectionOnly': {
      onProgress('Building from your collection...');
      const result = await generateCollectionOnly(archetype, referenceMap, collection, formatRules, onProgress);
      mainboard = result.mainboard;
      unfillableSlots = result.unfillableSlots;
      break;
    }
    case 'budgetSmart': {
      onProgress('Building budget-optimized deck...');
      const result = await generateBudgetSmart(archetype, referenceMap, collection, formatRules, onProgress, budgetThreshold);
      mainboard = result.mainboard;
      substitutions = result.substitutions;
      break;
    }
    default:
      throw new Error(`Unknown generation mode: ${mode}`);
  }

  // Prepend the build-around card itself to the mainboard (if not already present)
  const buildAroundName = card.name?.toLowerCase();
  const alreadyIncluded = mainboard.some((c) => c.name?.toLowerCase() === buildAroundName);
  if (!alreadyIncluded) {
    mainboard.unshift({
      name: card.name,
      quantity: 1,
      scryfallId: card.scryfallId ?? card.id ?? null,
      oracleId: card.oracleId ?? card.oracle_id ?? null,
      cmc: card.cmc ?? 0,
      role: 'build-around',
      price: getPrice(card),
      typeLine: card.typeLine ?? card.type_line ?? '',
      imageUris: card.imageUris ?? card.image_uris ?? null,
      colors: card.colors ?? [],
      colorIdentity: card.colorIdentity ?? card.color_identity ?? [],
      isBuildAround: true,
    });
  }

  const sideboard = formatRules.sideboardSize > 0 ? [] : [];

  onProgress('Validating deck against rules...');
  const deckObj = { mainboard, sideboard, format, colors: archetype.colors };
  const commanderColors = (format === 'commander' || format === 'brawl') ? archetype.colors : null;
  const validation = validateDeck(deckObj, format, commanderColors);

  onProgress('Done!');

  const nonLandCards = mainboard.filter((c) => c.role !== 'land');
  const landCards = mainboard.filter((c) => c.role === 'land');
  const totalCost = mainboard.reduce((sum, c) => sum + (c.price ?? 0) * (c.quantity ?? 1), 0);
  const ownedCount = mainboard.filter((c) => c.owned).reduce((s, c) => s + (c.quantity ?? 1), 0);

  return {
    deck: {
      name: `${card.name} - ${mode === 'bestPossible' ? 'Best' : mode === 'collectionOnly' ? 'Collection' : 'Budget'}`,
      format,
      colors: archetype.colors,
      archetype: archetype.id,
      strategy: archetype.strategy,
      buildAroundCard: card.name,
      mainboard,
      sideboard,
      landCount: landCards.reduce((s, c) => s + (c.quantity ?? 1), 0),
      nonLandCount: nonLandCards.reduce((s, c) => s + (c.quantity ?? 1), 0),
      startingLife: formatRules.startingLife,
    },
    meta: {
      mode,
      archetypeId: archetype.id,
      archetypeName: `Built around ${card.name}`,
      referenceCount,
      substitutions,
      unfillableSlots,
      totalCost: Math.round(totalCost * 100) / 100,
      ownedCount,
      totalCards: mainboard.reduce((s, c) => s + (c.quantity ?? 1), 0),
      formatRules: {
        minDeckSize: formatRules.minDeckSize,
        maxDeckSize: formatRules.maxDeckSize,
        maxCopies: formatRules.maxCopies,
        singleton: formatRules.singleton,
        startingLife: formatRules.startingLife,
      },
    },
    validation,
  };
}

export default generateDeck;
