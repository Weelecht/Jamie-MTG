# MTG Rules Reference

A condensed reference of the Magic: The Gathering Comprehensive Rules (effective February 27, 2026), organized for quick lookup during development.

**Full rules**: `MTG_Comprehensive_Rules.md` in project root (950KB, 8,340 lines, 3,219 rules)

**Source**: [media.wizards.com/2026/downloads/MagicCompRules 20260227.pdf](https://media.wizards.com/2026/downloads/MagicCompRules%2020260227.pdf)

---

## Document Structure

The comprehensive rules are organized into 9 major sections (146 subsections), a glossary, and credits:

| Section | Rules | Topic |
|---------|-------|-------|
| 1 | 100-123 | Game Concepts |
| 2 | 200-213 | Parts of a Card |
| 3 | 300-315 | Card Types |
| 4 | 400-408 | Zones |
| 5 | 500-514 | Turn Structure |
| 6 | 600-616 | Spells, Abilities, and Effects |
| 7 | 700-732 | Additional Rules (keywords, state-based actions, special cards) |
| 8 | 800-811 | Multiplayer Rules |
| 9 | 900-905 | Casual Variants (Commander, Planechase, etc.) |

---

## Key Concepts for Development

### Card Characteristics (Rule 109.3)

An object's **characteristics** are: name, mana cost, color, color indicator, card type, subtype, supertype, rules text, abilities, power, toughness, loyalty, defense, hand modifier, and life modifier.

Everything else (tapped status, controller, what an Aura enchants, etc.) is NOT a characteristic.

### The Five Colors (Rule 105)

- **White** {W}, **Blue** {U}, **Black** {B}, **Red** {R}, **Green** {G}
- A **monocolored** object has exactly one color
- A **multicolored** object has two or more colors
- A **colorless** object has no color (colorless is NOT a color)
- There are **10 color pairs**: WU, WB, UB, UR, BR, BG, RG, RW, GW, GU

### Mana (Rule 106)

- **6 types of mana**: white, blue, black, red, green, colorless
- **Generic mana** (like {3}) can be paid with any type
- **Colorless mana** {C} can only be paid with colorless mana
- **Hybrid mana** (like {W/U}) can be paid with either color
- **Phyrexian mana** (like {W/P}) can be paid with color OR 2 life

### Mana Symbols (Rule 107.4)

| Symbol | Meaning |
|--------|---------|
| {W} {U} {B} {R} {G} | Colored mana |
| {C} | Colorless mana |
| {0} {1} {2} ... {X} | Generic mana |
| {W/U} etc. | Hybrid mana |
| {2/W} etc. | Monocolored hybrid |
| {W/P} etc. | Phyrexian mana |
| {S} | Snow mana |
| {T} | Tap symbol |
| {Q} | Untap symbol |
| {E} | Energy counter |
| {TK} | Ticket counter |

### Mana Value (Rule 202.3)

The **mana value** (formerly "converted mana cost") is the total mana in a cost, regardless of color. {1}{W}{W} = mana value 3. {X} in mana cost counts as 0 everywhere except on the stack.

---

## Card Types (Section 3)

### Permanent Types (can exist on the battlefield)
| Type | Rule | Notes |
|------|------|-------|
| **Artifact** | 301 | Includes Equipment (attaches to creatures), Vehicles (crew to animate), Fortifications (attach to lands) |
| **Battle** | 310 | Has defense counters. Subtypes: Siege. Has a protector. |
| **Creature** | 302 | Has power/toughness. Can attack and block. "Summoning sickness" = can't attack/tap unless controlled since start of turn or has haste |
| **Enchantment** | 303 | Includes Auras (attach to objects/players), Sagas (chapter abilities), Classes, Cases, Rooms |
| **Land** | 305 | Not cast (played as special action). One per turn. 5 basic types: Plains, Island, Swamp, Mountain, Forest |
| **Planeswalker** | 306 | Has loyalty. Can be attacked. Activate one loyalty ability per turn (sorcery speed). |

### Non-Permanent Types (can't exist on the battlefield)
| Type | Rule | Notes |
|------|------|-------|
| **Instant** | 304 | Can be cast any time you have priority |
| **Sorcery** | 307 | Can only be cast during your main phase, stack empty |
| **Kindred** | 308 | (formerly Tribal) Has creature subtypes but isn't a creature |

### Nontraditional Card Types
| Type | Rule | Notes |
|------|------|-------|
| **Dungeon** | 309 | Not a permanent. Venture mechanic. |
| **Plane** | 311 | Planechase variant |
| **Phenomenon** | 312 | Planechase variant |
| **Vanguard** | 313 | Vanguard variant |
| **Scheme** | 314 | Archenemy variant |
| **Conspiracy** | 315 | Conspiracy Draft variant |

### Supertypes (Rule 205.4)
- **Basic** (lands only - unlimited in deck)
- **Legendary** (legend rule: only one with same name per player)
- **Snow** (interacts with snow mana)
- **World** (world rule: newest stays, rest go to graveyard)
- **Ongoing** (schemes only)

---

## Zones (Section 4)

| Zone | Rule | Visibility | Notes |
|------|------|-----------|-------|
| **Library** | 401 | Hidden | Player's deck. Draw from top. Face down. |
| **Hand** | 402 | Hidden (to opponents) | Max hand size = 7 (discard in cleanup) |
| **Battlefield** | 403 | Public | Where permanents exist |
| **Graveyard** | 404 | Public | Discard pile. Face up. Order matters (don't reorder). |
| **Stack** | 405 | Public | Where spells/abilities wait to resolve (LIFO) |
| **Exile** | 406 | Public (usually) | Removed cards. Some face-down. |
| **Ante** | 407 | Public | Obsolete gambling zone |
| **Command** | 408 | Public | Commanders, emblems, dungeons, planes, schemes |

---

## Turn Structure (Section 5)

```
BEGINNING PHASE
  1. Untap Step (502) - untap all, no priority
  2. Upkeep Step (503) - "at the beginning of your upkeep" triggers
  3. Draw Step (504) - draw 1 card, then priority

FIRST MAIN PHASE (505)
  - Can play a land, cast any spell type

COMBAT PHASE
  4. Beginning of Combat (507)
  5. Declare Attackers (508) - choose attackers, tap them
  6. Declare Blockers (509) - defending player assigns blockers
  7. Combat Damage (510) - damage dealt simultaneously
     (First strike/double strike: extra combat damage step before this)
  8. End of Combat (511)

SECOND MAIN PHASE (505)
  - Same as first main phase

ENDING PHASE
  9. End Step (513) - "at the beginning of your end step" triggers
  10. Cleanup Step (514) - discard to hand size, remove "until end of turn" effects, no priority (usually)
```

**Key**: The player who goes first skips their draw step on turn 1 (rule 103.8a).

---

## Deck Construction Rules

### Constructed (Rule 100.2a)
- Minimum **60 cards**
- No maximum deck size
- Max **4 copies** of any card (by English name), except basic lands (unlimited)
- **Sideboard**: up to 15 cards (4-copy limit applies to deck + sideboard combined)

### Limited (Rule 100.2b)
- Minimum **40 cards**
- No copy limit (use what you open)
- All unopened cards = sideboard

### Commander (Rule 903)
- Exactly **100 cards** (including commander)
- **Singleton**: only 1 copy of each card (except basic lands)
- **Color identity**: deck cards must match commander's color identity
- Commander starts in **command zone**
- **Starting life**: 40
- **Commander damage**: 21+ combat damage from same commander = lose
- **Commander tax**: costs {2} more each time cast from command zone after the first

---

## Key Keyword Abilities (Rule 702)

### Evergreen (appear in every set)
| Keyword | Effect |
|---------|--------|
| **Deathtouch** | Any damage dealt is lethal |
| **Defender** | Can't attack |
| **Double strike** | Deals first strike AND normal combat damage |
| **First strike** | Deals combat damage before creatures without it |
| **Flash** | Can be cast any time you could cast an instant |
| **Flying** | Can only be blocked by creatures with flying or reach |
| **Haste** | Can attack/tap the turn it enters |
| **Hexproof** | Can't be targeted by opponents |
| **Indestructible** | Can't be destroyed by damage or "destroy" effects |
| **Lifelink** | Damage dealt also gains you that much life |
| **Menace** | Can only be blocked by 2+ creatures |
| **Reach** | Can block creatures with flying |
| **Trample** | Excess combat damage carries over to defending player |
| **Vigilance** | Doesn't tap when attacking |
| **Ward** | When targeted, counter unless opponent pays ward cost |

### Common Non-Evergreen
| Keyword | Effect |
|---------|--------|
| **Equip** | Attach Equipment to creature (sorcery speed) |
| **Cycling** | Discard + pay cost to draw a card |
| **Kicker** | Optional additional cost for enhanced effect |
| **Flashback** | Cast from graveyard for flashback cost, then exile |
| **Morph/Disguise** | Cast face-down as 2/2, flip up for cost |
| **Convoke** | Tap creatures to help pay for spell |
| **Toxic N** | Combat damage gives N poison counters (10 = lose) |
| **Discover N** | Exile from library until you hit a nonland with MV <= N, cast or hand |

---

## State-Based Actions (Rule 704)

These are checked whenever a player would receive priority:

| Condition | Result |
|-----------|--------|
| Life total 0 or less | Player loses |
| Drew from empty library | Player loses |
| 10+ poison counters | Player loses |
| Creature with 0 or less toughness | Goes to graveyard |
| Creature dealt lethal damage | Goes to graveyard (destroyed) |
| Planeswalker with 0 loyalty | Goes to graveyard |
| Battle with 0 defense counters | Source of trigger, then graveyard |
| 2+ legendary permanents with same name (same controller) | Controller chooses one, rest go to graveyard |
| Aura not attached to legal object | Goes to graveyard |
| Equipment/Fortification attached to illegal object | Becomes unattached |
| Token not on battlefield | Ceases to exist |
| +1/+1 and -1/-1 counters on same permanent | Remove in pairs |

---

## Winning and Losing (Rule 104)

### Ways to Win
- All opponents have left the game
- An effect says you win

### Ways to Lose
- Life total 0 or less (state-based action)
- Required to draw from empty library (state-based action)
- 10+ poison counters (state-based action)
- An effect says you lose
- Concede (special action, instant speed)
- In Commander: 21+ combat damage from same commander

### Draw
- All remaining players lose simultaneously
- Mandatory infinite loop with no way to break it
- An effect says the game is a draw

---

## Predefined Tokens (Rule 111.10)

| Token | Type | Stats | Ability |
|-------|------|-------|---------|
| **Treasure** | Artifact | - | {T}, Sacrifice: Add one mana of any color |
| **Food** | Artifact | - | {2}, {T}, Sacrifice: Gain 3 life |
| **Clue** | Artifact | - | {2}, Sacrifice: Draw a card |
| **Blood** | Artifact | - | {1}, {T}, Discard, Sacrifice: Draw a card |
| **Map** | Artifact | - | {1}, {T}, Sacrifice: Target creature explores (sorcery) |
| **Powerstone** | Artifact | - | {T}: Add {C} (can't cast nonartifact spells) |
| **Incubator** | Artifact (DFC) | 0/0 back | {2}: Transform (becomes Phyrexian creature) |
| **Shard** | Enchantment | - | {2}, Sacrifice: Scry 1, draw a card |
| **Walker** | Creature (Zombie) | 2/2 | Named "Walker" |
| **Role** | Enchantment (Aura) | - | Various (Young Hero, Monster, Royal, etc.) |

---

## Format Legalities

The app tracks format legality per card. Common constructed formats:

| Format | Deck Size | Sets Allowed | Life |
|--------|-----------|-------------|------|
| **Standard** | 60+ | Last ~2 years of sets | 20 |
| **Pioneer** | 60+ | Return to Ravnica forward | 20 |
| **Modern** | 60+ | 8th Edition forward | 20 |
| **Legacy** | 60+ | All sets (ban list) | 20 |
| **Vintage** | 60+ | All sets (restricted list) | 20 |
| **Commander** | 100 (singleton) | All sets (ban list) | 40 |
| **Pauper** | 60+ | Commons only | 20 |
| **Brawl** | 60 (singleton) | Standard sets | 25 (2p) / 30 (mp) |

---

## Golden Rules (Rule 101)

1. **Card text beats rules** - When a card contradicts the rules, the card wins (except conceding)
2. **"Can't" beats "can"** - If one effect allows and another prevents, prevention wins
3. **Impossible = ignored** - Impossible instructions are simply skipped
4. **APNAP order** - Active Player, Nonactive Player - when simultaneous choices needed

---

## Useful Rule References by Feature

| App Feature | Relevant Rules |
|-------------|---------------|
| Card display | 200-213 (parts of a card) |
| Mana cost rendering | 107.4 (mana symbols), 202 (mana cost) |
| Color identity (Commander) | 903.4 |
| Deck validation | 100.2 (constructed), 100.2b (limited), 903 (Commander) |
| Card type filtering | 205 (type line), 300-315 (card types) |
| Keyword display | 702 (all keyword abilities) |
| Format legality | 100.6 (tournaments) |
| Creature stats | 208 (power/toughness), 302 (creatures) |
| Planeswalker loyalty | 209 (loyalty), 306 (planeswalkers) |
| Battle defense | 210 (defense), 310 (battles) |
