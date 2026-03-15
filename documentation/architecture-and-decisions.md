# Jamie MTG — Architecture & Technical Reference

*Last updated: March 15, 2026*

---

## Stack

- **React 19** + **Vite 6** (dev server + build)
- **Zustand** for state management (3 stores)
- **Dexie** (IndexedDB wrapper) for client-side persistence
- **Fuse.js** for fuzzy text matching (OCR card scanner)
- **PapaParse** for CSV parsing
- **react-virtuoso** for virtualized card grids
- **CSS Modules** for component-scoped styling
- Light/dark theme via CSS custom properties on `[data-theme]`

---

## Project Structure

```
src/
  App.jsx                  # Routes (lazy-loaded)
  main.jsx                 # Entry point (BrowserRouter + StrictMode)
  index.css                # Theme variables, reset, utilities

  routes/
    Dashboard.jsx          # Home — card search, collection stats, quick actions
    CollectionPage.jsx     # View/filter/export collection (grid + list views)
    MetaDecksPage.jsx      # Browse decks from Moxfield/Archidekt (page title: "Decks")
    DeckDetailPage.jsx     # Single deck view with ownership matching + delete
    DeckBuilderPage.jsx    # Archetype-based + build-around-card generation
    ScannerPage.jsx        # Camera OCR card scanning
    ImportPage.jsx         # Text paste / CSV import workflow

  stores/
    useCollectionStore.js  # Card collection CRUD, stats, CSV export, aggregation
    useDeckStore.js        # Deck fetching, filtering, caching, saving, deleting
    useUIStore.js          # Theme, toasts, modal, search query

  services/
    api/
      scryfall.js          # Card search, lookup, autocomplete, batch collection
      moxfield.js          # Popular decks + deck detail (proxied via Vite)
      archidekt.js         # Popular decks + deck detail (proxied via Vite)
      rateLimiter.js       # Token-bucket (10 req/s) for Scryfall

    db/
      database.js          # Dexie schema: cards, collection, decks, archetypeCache

    deckGenerator/
      archetypes.js        # 17 archetype blueprints (slot-based with Scryfall queries)
      archetypeFetcher.js  # Fetches real meta decklists, aggregates card frequency
      cardScorer.js        # Multi-factor scoring (meta freq, role fit, curve, synergy, price)
      deckGenerator.js     # Core engine: 3 modes + build-around-card generation
      rules.js             # MTG Comprehensive Rules enforcement

    matching/
      deckMatcher.js       # Deck-vs-collection ownership comparison
      themeAnalyzer.js     # Card classification by 16 themes (regex-based)
      purchaseSuggester.js # Purchase prioritization, shopping links, price tiers

    parsers/
      cardListParser.js    # Plain-text card list parser (Arena format, sideboard markers)
      csvParser.js         # PapaParse CSV with header alias normalization
      formatDetector.js    # Auto-detect CSV vs plain text

    scanner/
      cameraManager.js     # Low-level camera access (getUserMedia)
      ocrEngine.js         # Tesseract.js wrapper (optional dep, lazy-loaded)
      cardMatcher.js       # Fuse.js fuzzy matching with OCR variant substitution

  hooks/
    useCardSearch.js       # Debounced Scryfall search + autocomplete + pagination
    useCamera.js           # Camera access, frame capture, cleanup
    useDeckMatch.js        # Deck-vs-collection ownership comparison
    useDeckGenerator.js    # Wraps deck generator engine with React state
    useImport.js           # Multi-step import workflow (parse → resolve → confirm)

  components/
    layout/  AppShell, NavBar, BottomTabs
    card/    CardGrid (virtuoso), CardImage, CardDetail, ManaSymbol
    deck/    DeckCard, DeckList, DeckMatchBadge, ModeSelector,
             ArchetypeSelector, BuildAroundPicker, DeckResult
    shared/  Button, Modal, SearchInput, LoadingSpinner, Toast
    import/  TextImportArea, CsvUploader, ImportPreview (with hover loupe)
```

---

## Data Layer

### Dexie Schema (v2)

| Table | Key | Indexes |
|-------|-----|---------|
| `cards` | `scryfallId` | oracleId, name, cmc, *colors, *colorIdentity, set, rarity |
| `collection` | `++id` (auto) | scryfallId, oracleId, name, set, collectorNumber, source, addedAt |
| `decks` | `id` | source, format, name, author, fetchedAt |
| `archetypeCache` | `archetypeId` | format, fetchedAt |

### Caching

- **Scryfall card data**: 7-day TTL (`SCRYFALL_CACHE_TTL`)
- **Archetype meta reference**: 24-hour TTL (`ARCHETYPE_CACHE_TTL`)
- Both use Dexie — check `cachedAt`/`fetchedAt` timestamp vs TTL

### External API Proxies (vite.config.js)

```
/api/moxfield   → https://api2.moxfield.com
/api/archidekt  → https://archidekt.com
```

These exist to avoid CORS in development. Production would need equivalent proxy/serverless config.

---

## Deck Builder System

### Three Generation Modes

| Mode | Description |
|------|-------------|
| **Best Possible** | Ideal deck using any card in existence (Scryfall + meta frequency) |
| **Collection Only** | Only cards the user owns; reports unfillable slots |
| **Budget Smart** | Starts with ideal deck, swaps cards above $X threshold with cheaper alternatives or owned cards |

### Archetype-Based Generation

Each archetype in `archetypes.js` defines:
- Identity (name, colors, format, strategy description)
- Functional slots with **roles** (payoff, enabler, removal, ramp, draw, finisher, protection, sweeper, flex)
- **Scryfall query strings** per slot — the queries encode MTG knowledge semantically
- Land configuration (dual land query, max duals)

The engine works **top-down**: start with what a real deck looks like, fill slots by scoring candidates.

### Build-Around-Card Generation

`generateAroundCard()` takes any card and:
1. Analyzes oracle text/keywords/type to detect the card's theme
2. Dynamically constructs an archetype blueprint with appropriate slot queries
3. Feeds it through the same generation pipeline (all 3 modes work)

Theme detection covers: lifegain, tokens, control, mill, sacrifice, spellslinger, graveyard, +1/+1 counters, aggro, voltron/equipment, and a generic fallback.

### Card Scoring (`cardScorer.js`)

Candidates are ranked by weighted composite score:
- **Meta frequency** (35%) — how often the card appears in real meta decks
- **Role fit** (30%) — oracle text pattern matching against the slot's role
- **Mana curve fit** (15%) — does CMC fill an under-represented bucket?
- **Synergy** (10%) — shared themes with other cards already in the deck
- **Price penalty** (10%) — only active in budget mode

### Meta Reference (`archetypeFetcher.js`)

Fetches real decklists from Moxfield + Archidekt, aggregates card frequency across them, and caches in `archetypeCache` table. Cards appearing in >10% of fetched decks make the reference list. This is how the generator knows what real players actually play.

---

## MTG Rules Enforcement

**Source of truth**: `/MTG_Comprehensive_Rules.md` (effective February 27, 2026)

All rules are encoded in `src/services/deckGenerator/rules.js`. Every generated deck is validated before being returned to the UI.

### Key Rules Enforced

| Rule | What it does |
|------|-------------|
| **100.2a** | Constructed: min 60 cards, max 4 copies per card (basic lands unlimited) |
| **100.4a** | Sideboard max 15; 4-of limit applies to deck + sideboard combined |
| **100.5** | No maximum deck size for non-Commander constructed |
| **101.1** | Card text overrides rules — "a deck can have any number of cards named ~" grants unlimited copies |
| **903.4** | Color identity = mana cost + rules text + color indicator + back face + adventure |
| **903.5a** | Commander: exactly 100 cards including commander |
| **903.5b** | Commander: singleton (basic lands exempt) |
| **903.5c** | Every color in a card's identity must be in the commander's identity |
| **903.5d** | Basic land types restricted to commander's color identity |
| **903.5e** | Commander: no sideboards |
| **903.7** | Commander starting life: 40 |
| **903.8** | Commander tax: +{2} per previous cast from command zone |

### Copy Limit Logic (`getMaxCopies`)

Per-card evaluation in this order:
1. Basic land → `Infinity`
2. Oracle text "a deck can have any number of cards named ~" → `Infinity` (Relentless Rats, Shadowborn Apostle, Dragon's Approach, etc.)
3. Oracle text "a deck can have up to N cards named ~" → N (Seven Dwarves = 7)
4. Otherwise → format default (4 for constructed, 1 for commander)

---

## Service Function Names

**Important**: The Moxfield and Archidekt services export different function names than what some code might expect:

| Service | Popular Decks | Deck Detail |
|---------|--------------|-------------|
| `moxfield.js` | `getPopularDecks(format, page)` | `getDeckById(id)` |
| `archidekt.js` | `getPopularDecks(format, page)` | `getDeckById(id)` |

The `useDeckStore` resolves these via dynamic import and looks up these exact names.

### Deck ID Prefixing

Deck IDs are stored with source prefix: `moxfield-abc123`, `archidekt-12345`, `user-1710...`. The store strips the prefix (`moxfield-`/`archidekt-`) before calling the respective API's `getDeckById()`.

---

## Known Patterns & Conventions

### Naming
- Hooks: `use{Feature}.js` (e.g. `useCardSearch`, `useDeckGenerator`)
- Stores: `use{Domain}Store.js`
- Services: feature-grouped directories under `services/`
- CSS: `{Component}.module.css` co-located with component

### Lazy Loading
- All route components are `lazy()` imported in `App.jsx`
- OCR engine (`tesseract.js`) is dynamically imported — not a required dependency
- Moxfield/Archidekt services are dynamically imported in the deck store

### Error Handling
- API failures are caught and either silently degraded (caching) or surfaced via toasts
- The deck generator catches reference fetch failures and proceeds without meta data
- Validation errors are displayed in the UI but don't block deck saving

### Theme System
- CSS variables defined on `:root` / `[data-theme='dark']` in `index.css`
- Theme persisted to `localStorage`, synced to `document.documentElement` attribute
- System preference (`prefers-color-scheme`) used as fallback

---

## Decisions & Rationale

### Why Scryfall queries as knowledge representation?
Queries like `o:"whenever you gain life"` semantically encode what a "lifegain payoff" IS. They self-update as new cards are printed — no manual card list maintenance needed.

### Why fetch meta decklists instead of hardcoding card lists?
Card frequency data from real players (Moxfield/Archidekt) provides the "what's actually good together" signal that pure keyword matching can't capture.

### Why client-side only (no backend)?
Zero infrastructure cost, instant offline capability after first load, all data in IndexedDB. The Scryfall/Moxfield/Archidekt APIs are public and free.

### Why Dexie version 2 migration?
Added `archetypeCache` table for persisting meta decklist aggregations. Dexie handles schema migrations transparently — existing `cards`, `collection`, `decks` data is preserved.

### Why per-card copy limit checks?
Rule 101.1 ("card text overrides rules") means the copy limit isn't a global constant — it depends on each card's oracle text. Cards like Relentless Rats explicitly override the singleton/4-of rule.
