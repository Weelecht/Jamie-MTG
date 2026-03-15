/**
 * Application-wide constants for Jamie-MTG.
 */

/** Supported MTG formats (slug form). */
export const MTG_FORMATS = [
  'standard',
  'modern',
  'pioneer',
  'legacy',
  'vintage',
  'commander',
  'pauper',
  'historic',
  'alchemy',
];

/** Human-readable display labels for each format. */
export const FORMAT_LABELS = {
  standard: 'Standard',
  modern: 'Modern',
  pioneer: 'Pioneer',
  legacy: 'Legacy',
  vintage: 'Vintage',
  commander: 'Commander',
  pauper: 'Pauper',
  historic: 'Historic',
  alchemy: 'Alchemy',
};

/** How long Scryfall card data stays fresh in IndexedDB (7 days in ms). */
export const SCRYFALL_CACHE_TTL = 7 * 24 * 60 * 60 * 1000;

/** Single-letter WUBRG code -> full colour name. */
export const COLOR_MAP = {
  W: 'White',
  U: 'Blue',
  B: 'Black',
  R: 'Red',
  G: 'Green',
};

/** Ordered list of mana colour letters. */
export const MANA_COLORS = ['W', 'U', 'B', 'R', 'G'];

/** How long archetype cache stays fresh (24 hours in ms). */
export const ARCHETYPE_CACHE_TTL = 24 * 60 * 60 * 1000;

/** Deck generation modes. */
export const GENERATION_MODES = ['bestPossible', 'collectionOnly', 'budgetSmart'];

/** Human-readable labels for generation modes. */
export const MODE_LABELS = {
  bestPossible: 'Best Possible',
  collectionOnly: 'Collection Only',
  budgetSmart: 'Budget Smart',
};

/** Descriptions for generation modes. */
export const MODE_DESCRIPTIONS = {
  bestPossible: 'Build the ideal deck using any cards, regardless of what you own',
  collectionOnly: 'Build the best deck possible using only cards in your collection',
  budgetSmart: 'Build a strong deck but swap expensive cards for budget alternatives or cards you own',
};

/** Functional roles a card can fill in a deck. */
export const CARD_ROLES = [
  'payoff', 'enabler', 'removal', 'ramp', 'draw',
  'finisher', 'protection', 'sweeper', 'flex',
];

/** Human-readable labels for card roles. */
export const ROLE_LABELS = {
  payoff: 'Payoff',
  enabler: 'Enabler',
  removal: 'Removal',
  ramp: 'Ramp',
  draw: 'Card Draw',
  finisher: 'Finisher',
  protection: 'Protection',
  sweeper: 'Board Wipe',
  flex: 'Utility',
};
