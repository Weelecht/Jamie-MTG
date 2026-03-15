/**
 * Card-related utility functions for Jamie-MTG.
 */

import { COLOR_MAP, MANA_COLORS } from './constants.js';

// ---------------------------------------------------------------------------
// Colour-pair & guild / shard / wedge naming
// ---------------------------------------------------------------------------

const COLOR_IDENTITY_NAMES = {
  // Mono
  W: 'White',
  U: 'Blue',
  B: 'Black',
  R: 'Red',
  G: 'Green',
  // Guilds (two-colour)
  WU: 'Azorius',
  WB: 'Orzhov',
  WR: 'Boros',
  WG: 'Selesnya',
  UB: 'Dimir',
  UR: 'Izzet',
  UG: 'Simic',
  BR: 'Rakdos',
  BG: 'Golgari',
  RG: 'Gruul',
  // Shards / wedges (three-colour)
  WUB: 'Esper',
  WUR: 'Jeskai',
  WUG: 'Bant',
  WBR: 'Mardu',
  WBG: 'Abzan',
  WRG: 'Naya',
  UBR: 'Grixis',
  UBG: 'Sultai',
  URG: 'Temur',
  BRG: 'Jund',
  // Four-colour (nephilim names)
  WUBR: 'Yore-Tiller',
  WUBG: 'Witch-Maw',
  WURG: 'Ink-Treader',
  WBRG: 'Dune-Brood',
  UBRG: 'Glint-Eye',
  // Five-colour
  WUBRG: 'Five-Color',
};

// ---------------------------------------------------------------------------
// Type-line keywords used for grouping
// ---------------------------------------------------------------------------

const TYPE_GROUPS = [
  { label: 'Creature', test: (t) => t.includes('creature') },
  { label: 'Planeswalker', test: (t) => t.includes('planeswalker') },
  { label: 'Instant', test: (t) => t.includes('instant') },
  { label: 'Sorcery', test: (t) => t.includes('sorcery') },
  { label: 'Artifact', test: (t) => t.includes('artifact') && !t.includes('creature') },
  { label: 'Enchantment', test: (t) => t.includes('enchantment') && !t.includes('creature') },
  { label: 'Land', test: (t) => t.includes('land') },
  { label: 'Battle', test: (t) => t.includes('battle') },
];

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Extract the best image URL from a card's `imageUris` object.
 *
 * @param {object} card       - Card record with `imageUris`.
 * @param {'small'|'normal'|'large'|'png'|'art_crop'|'border_crop'} [size='normal']
 * @returns {string|null}
 */
export function getCardImageUrl(card, size = 'normal') {
  if (!card) return null;

  const uris = card.imageUris ?? card.image_uris;
  if (!uris) return null;

  return uris[size] ?? uris.normal ?? uris.large ?? uris.small ?? null;
}

/**
 * Parse a mana-cost string like "{2}{W}{U}" into an ordered array of
 * symbol tokens: ["2", "W", "U"].
 *
 * @param {string} manaCost - Raw mana cost string.
 * @returns {string[]}
 */
export function formatManaCost(manaCost) {
  if (!manaCost) return [];
  const matches = manaCost.match(/\{([^}]+)\}/g);
  if (!matches) return [];
  return matches.map((m) => m.replace(/[{}]/g, ''));
}

/**
 * Convert a colour-identity array to its common name.
 *
 * @param {string[]} colors - e.g. ['W', 'U']
 * @returns {string} e.g. "Azorius", "Colorless"
 */
export function getColorIdentityLabel(colors) {
  if (!colors || colors.length === 0) return 'Colorless';

  // Sort into WUBRG order for consistent key lookup.
  const sorted = [...colors].sort(
    (a, b) => MANA_COLORS.indexOf(a) - MANA_COLORS.indexOf(b),
  );
  const key = sorted.join('');

  return COLOR_IDENTITY_NAMES[key] ?? sorted.map((c) => COLOR_MAP[c] ?? c).join('/');
}

/**
 * Return the USD price of a card as a number, or null if unavailable.
 *
 * @param {object} card - Card record with a `prices` object.
 * @returns {number|null} Price in US dollars (float).
 */
export function estimateCardValue(card) {
  if (!card?.prices) return null;

  const usd = card.prices.usd ?? card.prices.usd_foil ?? card.prices.usd_etched;
  if (usd === undefined || usd === null) return null;

  const parsed = parseFloat(usd);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * Group an array of cards by broad card type (Creature, Instant, etc.).
 *
 * @param {object[]} cards - Array of card records, each having a `typeLine`.
 * @returns {Record<string, object[]>} Keyed by group label.
 */
export function groupCardsByType(cards) {
  const groups = {};

  for (const card of cards) {
    const typeLine = (card.typeLine ?? card.type_line ?? '').toLowerCase();
    let placed = false;

    for (const { label, test } of TYPE_GROUPS) {
      if (test(typeLine)) {
        if (!groups[label]) groups[label] = [];
        groups[label].push(card);
        placed = true;
        break;
      }
    }

    if (!placed) {
      if (!groups['Other']) groups['Other'] = [];
      groups['Other'].push(card);
    }
  }

  return groups;
}
