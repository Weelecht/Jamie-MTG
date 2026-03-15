/**
 * Archetype registry -- slot-based deck blueprints.
 *
 * Each archetype defines functional ROLES (payoff, enabler, removal, etc.)
 * with Scryfall query strings that find cards fulfilling that role.
 * This lets the generator work top-down from what a real deck looks like,
 * rather than bottom-up from keyword aggregation.
 *
 * Scryfall query syntax IS the knowledge representation -- queries like
 * `o:"whenever you gain life"` will always find lifegain payoffs regardless
 * of which sets are in print.
 */

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Build a color filter for Scryfall queries.
 * For commander identity use `id:` (color identity), for others use `c:`.
 */
function colorFilter(colors, format) {
  const joined = colors.join('').toLowerCase();
  if (format === 'commander') {
    return `id<=${joined}`;
  }
  return `c<=${joined}`;
}

/**
 * Create a standard removal slot for given colors.
 */
function removalSlot(colors, format, count = 6) {
  const cf = colorFilter(colors, format);
  return {
    role: 'removal',
    count,
    scryfallQuery: `${cf} f:${format} (o:"destroy target" OR o:"exile target" OR o:/deals? \\d+ damage to/)`,
    priority: 3,
  };
}

/**
 * Create a standard card-draw slot.
 */
function drawSlot(colors, format, count = 4) {
  const cf = colorFilter(colors, format);
  return {
    role: 'draw',
    count,
    scryfallQuery: `${cf} f:${format} o:"draw" -t:land`,
    priority: 4,
  };
}

/**
 * Create a standard ramp slot.
 */
function rampSlot(colors, format, count = 4) {
  const cf = colorFilter(colors, format);
  return {
    role: 'ramp',
    count,
    scryfallQuery: `${cf} f:${format} (o:"add" o:"mana" OR o:"search your library for" o:"land")`,
    priority: 4,
  };
}

// ---------------------------------------------------------------------------
// Archetype definitions
// ---------------------------------------------------------------------------

const ARCHETYPES = [
  // ============================
  // STANDARD
  // ============================
  {
    id: 'orzhov-lifegain-standard',
    name: 'Orzhov Lifegain',
    colors: ['W', 'B'],
    format: 'standard',
    strategy: 'Gain life repeatedly to trigger powerful payoff effects. Use lifelink creatures and life-gain spells to fuel cards that reward you for gaining life.',
    deckSize: 60,
    landCount: 24,
    slots: [
      {
        role: 'payoff',
        count: 8,
        scryfallQuery: 'c<=wb f:standard o:"whenever you gain life"',
        priority: 1,
      },
      {
        role: 'enabler',
        count: 12,
        scryfallQuery: 'c<=wb f:standard (o:lifelink OR o:"you gain" o:"life") t:creature',
        priority: 2,
      },
      removalSlot(['W', 'B'], 'standard', 6),
      drawSlot(['W', 'B'], 'standard', 4),
      {
        role: 'finisher',
        count: 3,
        scryfallQuery: 'c<=wb f:standard cmc>=4 (o:"whenever you gain life" OR o:lifelink) pow>=4',
        priority: 5,
      },
      { role: 'flex', count: 3, priority: 6 },
    ],
    landConfig: {
      dualQuery: 'c<=wb f:standard t:land -t:basic produces:w produces:b',
      maxDuals: 12,
    },
    moxfieldSearch: 'lifegain',
    archidektFormat: 'standard',
  },

  {
    id: 'selesnya-tokens-standard',
    name: 'Selesnya Tokens',
    colors: ['W', 'G'],
    format: 'standard',
    strategy: 'Create a wide board of creature tokens, then pump them with anthem effects and overrun opponents.',
    deckSize: 60,
    landCount: 23,
    slots: [
      {
        role: 'payoff',
        count: 8,
        scryfallQuery: 'c<=wg f:standard (o:"tokens you control" OR o:"creatures you control get")',
        priority: 1,
      },
      {
        role: 'enabler',
        count: 14,
        scryfallQuery: 'c<=wg f:standard o:"create" o:"token"',
        priority: 2,
      },
      removalSlot(['W', 'G'], 'standard', 4),
      {
        role: 'protection',
        count: 3,
        scryfallQuery: 'c<=wg f:standard (o:"indestructible" OR o:"hexproof" OR o:"protection")',
        priority: 4,
      },
      { role: 'flex', count: 8, priority: 5 },
    ],
    landConfig: {
      dualQuery: 'c<=wg f:standard t:land -t:basic produces:w produces:g',
      maxDuals: 10,
    },
    moxfieldSearch: 'tokens selesnya',
    archidektFormat: 'standard',
  },

  {
    id: 'azorius-control-standard',
    name: 'Azorius Control',
    colors: ['W', 'U'],
    format: 'standard',
    strategy: 'Counter threats, wipe the board, and grind out card advantage until you can deploy a game-ending finisher.',
    deckSize: 60,
    landCount: 26,
    slots: [
      {
        role: 'removal',
        count: 4,
        scryfallQuery: 'c<=wu f:standard o:"counter target"',
        priority: 1,
      },
      {
        role: 'sweeper',
        count: 4,
        scryfallQuery: 'c<=wu f:standard (o:"destroy all" OR o:"exile all" OR o:"damage to each creature")',
        priority: 1,
      },
      {
        role: 'removal',
        count: 4,
        scryfallQuery: 'c<=wu f:standard (o:"exile target" OR o:"destroy target")',
        priority: 2,
      },
      drawSlot(['W', 'U'], 'standard', 6),
      {
        role: 'finisher',
        count: 4,
        scryfallQuery: 'c<=wu f:standard cmc>=4 (t:creature OR t:planeswalker) pow>=3',
        priority: 5,
      },
      { role: 'flex', count: 6, priority: 6 },
    ],
    landConfig: {
      dualQuery: 'c<=wu f:standard t:land -t:basic produces:w produces:u',
      maxDuals: 14,
    },
    moxfieldSearch: 'azorius control',
    archidektFormat: 'standard',
  },

  {
    id: 'mono-red-aggro-standard',
    name: 'Mono Red Aggro',
    colors: ['R'],
    format: 'standard',
    strategy: 'Deploy cheap, aggressive creatures and burn spells to close the game before opponents stabilize.',
    deckSize: 60,
    landCount: 22,
    slots: [
      {
        role: 'enabler',
        count: 16,
        scryfallQuery: 'c:r f:standard t:creature cmc<=2 pow>=2',
        priority: 1,
      },
      {
        role: 'payoff',
        count: 4,
        scryfallQuery: 'c:r f:standard t:creature cmc<=3 (o:haste OR o:"first strike" OR o:"double strike")',
        priority: 2,
      },
      {
        role: 'removal',
        count: 8,
        scryfallQuery: 'c:r f:standard (t:instant OR t:sorcery) o:/deals? \\d+ damage/',
        priority: 2,
      },
      {
        role: 'finisher',
        count: 4,
        scryfallQuery: 'c:r f:standard t:creature cmc>=3 pow>=3 (o:haste OR o:trample)',
        priority: 3,
      },
      { role: 'flex', count: 6, priority: 5 },
    ],
    landConfig: {
      dualQuery: 'c:r f:standard t:land -t:basic produces:r',
      maxDuals: 4,
    },
    moxfieldSearch: 'mono red aggro',
    archidektFormat: 'standard',
  },

  {
    id: 'dimir-mill-standard',
    name: 'Dimir Mill',
    colors: ['U', 'B'],
    format: 'standard',
    strategy: 'Win by emptying the opponent\'s library using mill effects, supported by control elements.',
    deckSize: 60,
    landCount: 25,
    slots: [
      {
        role: 'payoff',
        count: 8,
        scryfallQuery: 'c<=ub f:standard o:mill',
        priority: 1,
      },
      {
        role: 'enabler',
        count: 8,
        scryfallQuery: 'c<=ub f:standard (o:"cards from the top" o:"graveyard" OR o:mill)',
        priority: 2,
      },
      {
        role: 'removal',
        count: 6,
        scryfallQuery: 'c<=ub f:standard (o:"counter target" OR o:"destroy target" OR o:"exile target")',
        priority: 3,
      },
      drawSlot(['U', 'B'], 'standard', 5),
      { role: 'flex', count: 8, priority: 5 },
    ],
    landConfig: {
      dualQuery: 'c<=ub f:standard t:land -t:basic produces:u produces:b',
      maxDuals: 12,
    },
    moxfieldSearch: 'dimir mill',
    archidektFormat: 'standard',
  },

  {
    id: 'gruul-aggro-standard',
    name: 'Gruul Aggro',
    colors: ['R', 'G'],
    format: 'standard',
    strategy: 'Play efficiently-costed creatures with haste and trample, backed by pump spells and removal.',
    deckSize: 60,
    landCount: 23,
    slots: [
      {
        role: 'enabler',
        count: 14,
        scryfallQuery: 'c<=rg f:standard t:creature cmc<=3 pow>=2',
        priority: 1,
      },
      {
        role: 'payoff',
        count: 6,
        scryfallQuery: 'c<=rg f:standard t:creature (o:trample OR o:haste) pow>=3',
        priority: 2,
      },
      removalSlot(['R', 'G'], 'standard', 4),
      {
        role: 'finisher',
        count: 4,
        scryfallQuery: 'c<=rg f:standard t:creature cmc>=4 pow>=4',
        priority: 3,
      },
      rampSlot(['R', 'G'], 'standard', 2),
      { role: 'flex', count: 7, priority: 5 },
    ],
    landConfig: {
      dualQuery: 'c<=rg f:standard t:land -t:basic produces:r produces:g',
      maxDuals: 10,
    },
    moxfieldSearch: 'gruul aggro',
    archidektFormat: 'standard',
  },

  {
    id: 'rakdos-sacrifice-standard',
    name: 'Rakdos Sacrifice',
    colors: ['B', 'R'],
    format: 'standard',
    strategy: 'Sacrifice your own permanents to trigger death effects and drain the opponent\'s life total.',
    deckSize: 60,
    landCount: 24,
    slots: [
      {
        role: 'payoff',
        count: 8,
        scryfallQuery: 'c<=br f:standard (o:"whenever" o:"dies" OR o:"whenever you sacrifice")',
        priority: 1,
      },
      {
        role: 'enabler',
        count: 10,
        scryfallQuery: 'c<=br f:standard (o:"sacrifice" o:"creature" OR o:"create" o:"token")',
        priority: 2,
      },
      removalSlot(['B', 'R'], 'standard', 6),
      drawSlot(['B', 'R'], 'standard', 4),
      { role: 'flex', count: 8, priority: 5 },
    ],
    landConfig: {
      dualQuery: 'c<=br f:standard t:land -t:basic produces:b produces:r',
      maxDuals: 12,
    },
    moxfieldSearch: 'rakdos sacrifice',
    archidektFormat: 'standard',
  },

  // ============================
  // PIONEER
  // ============================
  {
    id: 'izzet-phoenix-pioneer',
    name: 'Izzet Phoenix',
    colors: ['U', 'R'],
    format: 'pioneer',
    strategy: 'Cast cheap spells to return Arclight Phoenix from the graveyard, leveraging cantrips and prowess creatures.',
    deckSize: 60,
    landCount: 22,
    slots: [
      {
        role: 'payoff',
        count: 8,
        scryfallQuery: 'c<=ur f:pioneer t:creature (o:prowess OR o:"Whenever you cast" o:"instant or sorcery")',
        priority: 1,
      },
      {
        role: 'enabler',
        count: 16,
        scryfallQuery: 'c<=ur f:pioneer (t:instant OR t:sorcery) cmc<=2 (o:draw OR o:scry OR o:damage)',
        priority: 2,
      },
      {
        role: 'removal',
        count: 4,
        scryfallQuery: 'c<=ur f:pioneer (t:instant OR t:sorcery) o:/deals? \\d+ damage/',
        priority: 3,
      },
      {
        role: 'protection',
        count: 2,
        scryfallQuery: 'c<=ur f:pioneer t:instant (o:"counter target" OR o:"return" o:"hand")',
        priority: 4,
      },
      { role: 'flex', count: 8, priority: 5 },
    ],
    landConfig: {
      dualQuery: 'c<=ur f:pioneer t:land -t:basic produces:u produces:r',
      maxDuals: 12,
    },
    moxfieldSearch: 'izzet phoenix',
    archidektFormat: 'pioneer',
  },

  {
    id: 'rakdos-midrange-pioneer',
    name: 'Rakdos Midrange',
    colors: ['B', 'R'],
    format: 'pioneer',
    strategy: 'Disrupt the opponent with discard and removal, then close with efficient threats and planeswalkers.',
    deckSize: 60,
    landCount: 24,
    slots: [
      {
        role: 'enabler',
        count: 10,
        scryfallQuery: 'c<=br f:pioneer t:creature cmc<=3 pow>=2',
        priority: 1,
      },
      removalSlot(['B', 'R'], 'pioneer', 8),
      {
        role: 'payoff',
        count: 4,
        scryfallQuery: 'c<=br f:pioneer (t:planeswalker OR (t:creature cmc>=3 pow>=3))',
        priority: 2,
      },
      {
        role: 'protection',
        count: 4,
        scryfallQuery: 'c<=br f:pioneer o:"discard"',
        priority: 3,
      },
      drawSlot(['B', 'R'], 'pioneer', 4),
      { role: 'flex', count: 6, priority: 5 },
    ],
    landConfig: {
      dualQuery: 'c<=br f:pioneer t:land -t:basic produces:b produces:r',
      maxDuals: 14,
    },
    moxfieldSearch: 'rakdos midrange',
    archidektFormat: 'pioneer',
  },

  // ============================
  // MODERN
  // ============================
  {
    id: 'jeskai-control-modern',
    name: 'Jeskai Control',
    colors: ['W', 'U', 'R'],
    format: 'modern',
    strategy: 'Counter, burn, and wrath your way to the late game, then win with powerful planeswalkers or resilient threats.',
    deckSize: 60,
    landCount: 26,
    slots: [
      {
        role: 'removal',
        count: 6,
        scryfallQuery: 'c<=wur f:modern t:instant (o:"counter target" OR o:"exile target")',
        priority: 1,
      },
      {
        role: 'sweeper',
        count: 3,
        scryfallQuery: 'c<=wur f:modern (o:"destroy all creatures" OR o:"exile all" OR o:"damage to each creature")',
        priority: 1,
      },
      {
        role: 'removal',
        count: 4,
        scryfallQuery: 'c<=wur f:modern (t:instant OR t:sorcery) o:/deals? \\d+ damage to/',
        priority: 2,
      },
      drawSlot(['W', 'U', 'R'], 'modern', 4),
      {
        role: 'finisher',
        count: 4,
        scryfallQuery: 'c<=wur f:modern (t:planeswalker OR (t:creature cmc>=3 pow>=3))',
        priority: 5,
      },
      { role: 'flex', count: 7, priority: 6 },
    ],
    landConfig: {
      dualQuery: 'c<=wur f:modern t:land -t:basic (produces:w OR produces:u OR produces:r)',
      maxDuals: 16,
    },
    moxfieldSearch: 'jeskai control',
    archidektFormat: 'modern',
  },

  {
    id: 'burn-modern',
    name: 'Burn',
    colors: ['R'],
    format: 'modern',
    strategy: 'Race to deal 20 damage as fast as possible with cheap burn spells and aggressive creatures.',
    deckSize: 60,
    landCount: 20,
    slots: [
      {
        role: 'enabler',
        count: 12,
        scryfallQuery: 'c<=r f:modern t:creature cmc<=2 (o:haste OR pow>=2)',
        priority: 1,
      },
      {
        role: 'payoff',
        count: 16,
        scryfallQuery: 'c<=r f:modern (t:instant OR t:sorcery) cmc<=2 o:/deals? \\d+ damage/',
        priority: 1,
      },
      {
        role: 'finisher',
        count: 4,
        scryfallQuery: 'c<=r f:modern cmc<=3 (o:/deals? \\d+ damage/ OR o:haste) pow>=3',
        priority: 3,
      },
      { role: 'flex', count: 8, priority: 5 },
    ],
    landConfig: {
      dualQuery: 'c<=r f:modern t:land -t:basic produces:r',
      maxDuals: 4,
    },
    moxfieldSearch: 'burn',
    archidektFormat: 'modern',
  },

  {
    id: 'merfolk-tribal-modern',
    name: 'Merfolk Tribal',
    colors: ['U'],
    format: 'modern',
    strategy: 'Deploy lords and tribal synergies to build an overwhelming board of Merfolk creatures.',
    deckSize: 60,
    landCount: 20,
    slots: [
      {
        role: 'payoff',
        count: 12,
        scryfallQuery: 'c<=u f:modern t:creature t:merfolk (o:"other Merfolk" OR o:"Merfolk you control")',
        priority: 1,
      },
      {
        role: 'enabler',
        count: 12,
        scryfallQuery: 'c<=u f:modern t:creature t:merfolk cmc<=3',
        priority: 2,
      },
      {
        role: 'protection',
        count: 4,
        scryfallQuery: 'c<=u f:modern t:instant (o:"counter target" OR o:"hexproof" OR o:"unblockable")',
        priority: 3,
      },
      drawSlot(['U'], 'modern', 4),
      { role: 'flex', count: 8, priority: 5 },
    ],
    landConfig: {
      dualQuery: 'c<=u f:modern t:land -t:basic produces:u',
      maxDuals: 4,
    },
    moxfieldSearch: 'merfolk tribal',
    archidektFormat: 'modern',
  },

  // ============================
  // COMMANDER
  // ============================
  {
    id: 'lifegain-commander',
    name: 'Lifegain',
    colors: ['W', 'B'],
    format: 'commander',
    strategy: 'Build around life gain triggers to drain opponents, create tokens, and overwhelm with an army of growing threats.',
    deckSize: 100,
    landCount: 37,
    slots: [
      {
        role: 'payoff',
        count: 12,
        scryfallQuery: 'id<=wb f:commander o:"whenever you gain life"',
        priority: 1,
      },
      {
        role: 'enabler',
        count: 15,
        scryfallQuery: 'id<=wb f:commander (o:lifelink OR o:"you gain" o:"life") t:creature',
        priority: 2,
      },
      removalSlot(['W', 'B'], 'commander', 8),
      {
        role: 'sweeper',
        count: 3,
        scryfallQuery: 'id<=wb f:commander (o:"destroy all" OR o:"exile all creatures")',
        priority: 3,
      },
      drawSlot(['W', 'B'], 'commander', 6),
      rampSlot(['W', 'B'], 'commander', 6),
      {
        role: 'finisher',
        count: 4,
        scryfallQuery: 'id<=wb f:commander cmc>=5 (o:"whenever you gain life" OR o:"each opponent loses")',
        priority: 5,
      },
      { role: 'flex', count: 9, priority: 6 },
    ],
    landConfig: {
      dualQuery: 'id<=wb f:commander t:land -t:basic produces:w produces:b',
      maxDuals: 15,
    },
    moxfieldSearch: 'lifegain orzhov',
    archidektFormat: 'commander',
  },

  {
    id: 'tokens-commander',
    name: 'Token Swarm',
    colors: ['W', 'G'],
    format: 'commander',
    strategy: 'Create massive numbers of creature tokens and pump them with anthems, overruns, and convoke synergies.',
    deckSize: 100,
    landCount: 37,
    slots: [
      {
        role: 'payoff',
        count: 10,
        scryfallQuery: 'id<=wg f:commander (o:"tokens you control" OR o:"creatures you control get" OR o:"number of creatures")',
        priority: 1,
      },
      {
        role: 'enabler',
        count: 16,
        scryfallQuery: 'id<=wg f:commander o:"create" o:"token"',
        priority: 2,
      },
      removalSlot(['W', 'G'], 'commander', 7),
      {
        role: 'sweeper',
        count: 2,
        scryfallQuery: 'id<=wg f:commander (o:"destroy all" o:"-creature" OR o:"exile all")',
        priority: 3,
      },
      drawSlot(['W', 'G'], 'commander', 5),
      rampSlot(['W', 'G'], 'commander', 8),
      { role: 'flex', count: 15, priority: 5 },
    ],
    landConfig: {
      dualQuery: 'id<=wg f:commander t:land -t:basic produces:w produces:g',
      maxDuals: 15,
    },
    moxfieldSearch: 'tokens selesnya',
    archidektFormat: 'commander',
  },

  {
    id: 'spellslinger-commander',
    name: 'Spellslinger',
    colors: ['U', 'R'],
    format: 'commander',
    strategy: 'Chain cheap instants and sorceries to trigger magecraft/prowess effects, copy spells, and overwhelm with spell-based value.',
    deckSize: 100,
    landCount: 36,
    slots: [
      {
        role: 'payoff',
        count: 10,
        scryfallQuery: 'id<=ur f:commander (o:"whenever you cast" o:"instant or sorcery" OR o:magecraft OR o:prowess)',
        priority: 1,
      },
      {
        role: 'enabler',
        count: 18,
        scryfallQuery: 'id<=ur f:commander (t:instant OR t:sorcery) cmc<=3 (o:draw OR o:scry OR o:damage OR o:copy)',
        priority: 2,
      },
      {
        role: 'removal',
        count: 6,
        scryfallQuery: 'id<=ur f:commander (t:instant OR t:sorcery) (o:"counter target" OR o:/deals? \\d+ damage/)',
        priority: 3,
      },
      {
        role: 'finisher',
        count: 3,
        scryfallQuery: 'id<=ur f:commander (o:"copy" o:"spell" OR o:"storm" OR o:"extra turn")',
        priority: 5,
      },
      rampSlot(['U', 'R'], 'commander', 8),
      drawSlot(['U', 'R'], 'commander', 4),
      { role: 'flex', count: 15, priority: 6 },
    ],
    landConfig: {
      dualQuery: 'id<=ur f:commander t:land -t:basic produces:u produces:r',
      maxDuals: 14,
    },
    moxfieldSearch: 'spellslinger izzet',
    archidektFormat: 'commander',
  },

  {
    id: 'graveyard-commander',
    name: 'Graveyard Recursion',
    colors: ['B', 'G'],
    format: 'commander',
    strategy: 'Fill the graveyard and recur value creatures and spells, turning the graveyard into a second hand.',
    deckSize: 100,
    landCount: 37,
    slots: [
      {
        role: 'payoff',
        count: 10,
        scryfallQuery: 'id<=bg f:commander (o:"from your graveyard" o:"to the battlefield" OR o:"whenever a creature dies")',
        priority: 1,
      },
      {
        role: 'enabler',
        count: 14,
        scryfallQuery: 'id<=bg f:commander (o:mill OR o:"into your graveyard" OR o:"discard" OR o:dredge)',
        priority: 2,
      },
      removalSlot(['B', 'G'], 'commander', 8),
      drawSlot(['B', 'G'], 'commander', 5),
      rampSlot(['B', 'G'], 'commander', 8),
      {
        role: 'finisher',
        count: 4,
        scryfallQuery: 'id<=bg f:commander cmc>=5 (o:"from your graveyard" OR o:"whenever a creature dies") pow>=4',
        priority: 5,
      },
      { role: 'flex', count: 14, priority: 6 },
    ],
    landConfig: {
      dualQuery: 'id<=bg f:commander t:land -t:basic produces:b produces:g',
      maxDuals: 15,
    },
    moxfieldSearch: 'graveyard golgari',
    archidektFormat: 'commander',
  },

  {
    id: 'artifacts-commander',
    name: 'Artifact Synergy',
    colors: ['U'],
    format: 'commander',
    strategy: 'Abuse artifact synergies to generate mana, draw cards, and assemble combos or overwhelming board states.',
    deckSize: 100,
    landCount: 35,
    slots: [
      {
        role: 'payoff',
        count: 10,
        scryfallQuery: 'id<=u f:commander (o:"artifacts you control" OR o:"whenever" o:"artifact" o:"enters")',
        priority: 1,
      },
      {
        role: 'enabler',
        count: 18,
        scryfallQuery: 'id<=u f:commander t:artifact cmc<=4',
        priority: 2,
      },
      removalSlot(['U'], 'commander', 5),
      drawSlot(['U'], 'commander', 6),
      rampSlot(['U'], 'commander', 10),
      {
        role: 'finisher',
        count: 4,
        scryfallQuery: 'id<=u f:commander t:artifact cmc>=5',
        priority: 5,
      },
      { role: 'flex', count: 12, priority: 6 },
    ],
    landConfig: {
      dualQuery: 'id<=u f:commander t:land -t:basic produces:u',
      maxDuals: 8,
    },
    moxfieldSearch: 'artifact',
    archidektFormat: 'commander',
  },

  // ============================
  // PAUPER
  // ============================
  {
    id: 'mono-red-aggro-pauper',
    name: 'Mono Red Burn',
    colors: ['R'],
    format: 'pauper',
    strategy: 'Combine cheap creatures with direct damage spells to close the game quickly.',
    deckSize: 60,
    landCount: 18,
    slots: [
      {
        role: 'enabler',
        count: 16,
        scryfallQuery: 'c:r f:pauper t:creature cmc<=2 pow>=1',
        priority: 1,
      },
      {
        role: 'payoff',
        count: 12,
        scryfallQuery: 'c:r f:pauper (t:instant OR t:sorcery) cmc<=2 o:/deals? \\d+ damage/',
        priority: 1,
      },
      {
        role: 'finisher',
        count: 4,
        scryfallQuery: 'c:r f:pauper t:creature cmc>=2 pow>=2 (o:haste OR o:"first strike")',
        priority: 3,
      },
      { role: 'flex', count: 10, priority: 5 },
    ],
    landConfig: {
      dualQuery: 'c:r f:pauper t:land -t:basic produces:r',
      maxDuals: 0,
    },
    moxfieldSearch: 'burn pauper',
    archidektFormat: 'pauper',
  },
];

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Get all archetype definitions.
 * @returns {Array<object>}
 */
export function getAllArchetypes() {
  return ARCHETYPES;
}

/**
 * Get archetypes filtered by format.
 * @param {string} format
 * @returns {Array<object>}
 */
export function getArchetypesByFormat(format) {
  if (!format || format === 'all') return ARCHETYPES;
  return ARCHETYPES.filter((a) => a.format === format);
}

/**
 * Get a single archetype by ID.
 * @param {string} id
 * @returns {object|null}
 */
export function getArchetypeById(id) {
  return ARCHETYPES.find((a) => a.id === id) ?? null;
}

/**
 * Get unique formats that have archetypes defined.
 * @returns {string[]}
 */
export function getArchetypeFormats() {
  return [...new Set(ARCHETYPES.map((a) => a.format))];
}

export default ARCHETYPES;
