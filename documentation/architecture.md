# Jamie MTG — Architecture Reference

## Overview

React + Vite SPA for Magic: The Gathering deck building, collection management, and card scanning. Client-side only — all data persisted in IndexedDB via Dexie. External APIs accessed through Vite dev-server proxies (Moxfield, Archidekt, Gatherer) and directly (Scryfall).

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | React 19, Vite 6 |
| Routing | React Router v7 (`react-router`) |
| State | Zustand 5 (3 stores) |
| Persistence | Dexie 4 (IndexedDB) |
| Search | Fuse.js (fuzzy matching for OCR) |
| CSV | PapaParse |
| Virtualization | react-virtuoso (available, not heavily used yet) |
| Styling | CSS Modules (`.module.css` per component) |
| Theming | CSS custom properties, `data-theme` attribute on `<html>` |

## Directory Structure

```
src/
├── main.jsx                    # Entry point, BrowserRouter wrapping
├── App.jsx                     # Route definitions (lazy-loaded), theme effect
├── index.css                   # Global CSS, theme variables, reset
│
├── routes/                     # Page-level components (one per route)
│   ├── Dashboard.jsx           # Home page: card search, quick actions, stats
│   ├── CollectionPage.jsx      # Card collection: grid/list views, filters, deck builder sidebar, loupe
│   ├── MetaDecksPage.jsx       # Browse decks from Moxfield/Archidekt
│   ├── DeckDetailPage.jsx      # Single deck view with ownership matching
│   ├── DeckBuilderPage.jsx     # Auto-generate decks by theme/colors/format
│   ├── ScannerPage.jsx         # Camera OCR card scanning
│   └── ImportPage.jsx          # Text paste / CSV upload import workflow
│
├── components/
│   ├── layout/
│   │   ├── AppShell.jsx        # Outlet wrapper: NavBar + main + BottomTabs + Toast
│   │   ├── NavBar.jsx          # Top nav with links + theme toggle
│   │   └── BottomTabs.jsx      # Mobile bottom navigation
│   ├── card/
│   │   ├── CardGrid.jsx        # Responsive grid, accepts custom renderCard prop
│   │   ├── CardImage.jsx       # Lazy-loaded card image with skeleton + fallback
│   │   ├── CardDetail.jsx      # Full card info modal content (image, oracle text, prices, legalities, printings, add-to-collection)
│   │   └── ManaSymbol.jsx      # Colored mana pip circles
│   ├── deck/
│   │   ├── DeckCard.jsx        # Deck preview card (links to detail)
│   │   ├── DeckList.jsx        # Grouped card list by type (Creature, Instant, etc.)
│   │   └── DeckMatchBadge.jsx  # owned/total badge with color coding
│   ├── import/
│   │   ├── TextImportArea.jsx  # Textarea with Ctrl+Enter submit
│   │   ├── CsvUploader.jsx     # Drag-and-drop CSV file upload
│   │   └── ImportPreview.jsx   # Grid preview of resolved cards with loupe hover
│   └── shared/
│       ├── Button.jsx          # Styled button (primary/secondary, sm/md/lg)
│       ├── Modal.jsx           # Portal-based modal with Escape/overlay close
│       ├── SearchInput.jsx     # Debounced search with clear button
│       ├── LoadingSpinner.jsx  # CSS spinner
│       └── Toast.jsx           # Toast notification stack (auto-dismiss 3s)
│
├── stores/
│   ├── useCollectionStore.js   # Cards CRUD, stats computation, CSV export, oracle/name aggregation
│   ├── useDeckStore.js         # Deck fetching (Moxfield/Archidekt), caching, filtering, user deck save
│   └── useUIStore.js           # Theme toggle, toasts, modal, search query
│
├── hooks/
│   ├── useCardSearch.js        # Debounced Scryfall search + autocomplete + pagination
│   ├── useDeckMatch.js         # Compare deck vs collection (by oracleId)
│   ├── useCamera.js            # MediaStream management for scanner
│   └── useImport.js            # Multi-step import workflow (parse → resolve → confirm)
│
├── services/
│   ├── api/
│   │   ├── scryfall.js         # Card search, lookup, batch, autocomplete, printings (rate-limited)
│   │   ├── moxfield.js         # Popular decks + deck detail via /api/moxfield proxy
│   │   ├── archidekt.js        # Popular decks + deck detail via /api/archidekt proxy
│   │   ├── gatherer.js         # Wizards Gatherer fallback (RSC flight response parsing)
│   │   └── rateLimiter.js      # Token-bucket (10 req/s) for Scryfall compliance
│   ├── db/
│   │   └── database.js         # Dexie schema (cards, collection, decks, archetypeCache)
│   ├── matching/
│   │   ├── deckMatcher.js      # Deck-to-collection comparison by oracleId/name
│   │   ├── themeAnalyzer.js    # 16 theme classifiers (regex on oracle text/keywords), auto deck builder
│   │   └── purchaseSuggester.js# Prioritized buy list, shopping links (TCGPlayer, Card Kingdom)
│   ├── parsers/
│   │   ├── cardListParser.js   # Plain text parser (Arena/MTGO formats, sideboard detection)
│   │   ├── csvParser.js        # PapaParse-based CSV parser with header normalization
│   │   └── formatDetector.js   # Auto-detect CSV vs text input
│   ├── scanner/
│   │   ├── ocrEngine.js        # Tesseract.js wrapper (lazy import, crop top 20%, threshold)
│   │   ├── cardMatcher.js      # Fuse.js fuzzy matching with OCR variant correction
│   │   └── cameraManager.js    # Low-level camera access (framework-agnostic)
│   └── deckGenerator/
│       ├── archetypes.js       # 16 archetype blueprints with Scryfall queries per slot/role
│       ├── archetypeFetcher.js # Fetch meta decks → frequency-weighted reference lists (cached)
│       ├── cardScorer.js       # Multi-factor scoring: meta frequency, role fit, curve, synergy, price
│       └── deckGenerator.js    # 3 modes: bestPossible, collectionOnly, budgetSmart
│
└── utils/
    ├── constants.js            # Formats, colors, cache TTLs, generation modes, card roles
    ├── formatters.js           # Currency, date, percentage, truncation helpers
    └── cardUtils.js            # Image URL extraction, mana parsing, color identity naming, type grouping
```

## Routes

| Path | Component | Description |
|------|-----------|-------------|
| `/` | Dashboard | Card search (Scryfall), quick action cards, collection stats |
| `/collection` | CollectionPage | Full collection with grid/list views, color/type/CMC/rarity filters, sort, size slider, loupe hover, drag-to-deck sidebar, advanced keyword/strategy filters |
| `/decks` | MetaDecksPage | Browse popular decks from Moxfield/Archidekt with format/source tabs |
| `/decks/:source/:id` | DeckDetailPage | Deck detail with mainboard/sideboard/commander, ownership matching, missing cards list |
| `/builder` | DeckBuilderPage | Select theme + colors + format → auto-generate deck from collection |
| `/scanner` | ScannerPage | Camera capture → OCR → fuzzy match → confirm → add to collection |
| `/import` | ImportPage | Paste text or upload CSV → parse → Scryfall batch lookup → preview → add to collection |

## Data Model (Dexie / IndexedDB)

### `cards` table — Scryfall card cache
Primary key: `scryfallId`. Indexes: `oracleId`, `name`, `cmc`, `*colors`, `*colorIdentity`, `set`, `rarity`. Cached for 7 days (`SCRYFALL_CACHE_TTL`).

### `collection` table — User's card collection
Auto-increment `id`. Each row = one scryfallId + foil combo. Fields: `scryfallId`, `oracleId`, `name`, `quantity`, `foil`, `set`, `collectorNumber`, `source`, `colors`, `colorIdentity`, `price`, `imageUris`, `addedAt`.

### `decks` table — Cached/saved decks
Primary key: `id` (prefixed with source, e.g. `moxfield-abc123`). Fields: `source`, `format`, `name`, `author`, `mainboard[]`, `sideboard[]`, `commander[]`, `colors`, `fetchedAt`.

### `archetypeCache` table — Deck generator reference data
Primary key: `archetypeId`. Stores frequency-weighted reference lists from meta analysis. TTL: 24 hours.

## State Management (Zustand)

### `useCollectionStore`
- **State**: `cards` (object keyed by `scryfallId::foil`), `loading`, `stats` (totalCards, totalUnique, estimatedValue, colorBreakdown)
- **Actions**: `loadCollection()`, `addCards(entries[])`, `updateQuantity(id, qty)`, `removeCard(id)`, `clearCollection()`, `exportCsv()`
- **Getters**: `getCollectionByOracleId()`, `getCollectionByName()`, `computeStats()`

### `useDeckStore`
- **State**: `decks[]`, `loading`, `currentDeck`, `filters` (format, source, search)
- **Actions**: `fetchPopularDecks(format, page, source)`, `fetchDeckDetail(id, source)`, `setCurrentDeck()`, `setFilters()`, `loadCachedDecks()`, `saveUserDeck(deck)`
- **Getters**: `getFilteredDecks()`

### `useUIStore`
- **State**: `theme`, `searchQuery`, `toasts[]`, `modalContent`
- **Actions**: `toggleTheme()`, `setSearchQuery()`, `addToast(msg, type)`, `removeToast(id)`, `openModal()`, `closeModal()`

## API Integration

### Scryfall (direct, rate-limited)
- `searchCards(query, opts)` — Full-text search, paginated
- `getCardByName(name, fuzzy)` — Single card lookup
- `getCardById(scryfallId)` — UUID lookup
- `autocompleteCards(query)` — Name suggestions (not rate-limited)
- `getCardsByNames(names[])` — Batch lookup via `/cards/collection` (75 per request)
- `getCardPrintings(name)` — All set versions
- Rate limited: token bucket, 10 req/s, FIFO queue

### Moxfield (via Vite proxy `/api/moxfield` → `api2.moxfield.com`)
- `getPopularDecks(format, page)` — Trending decks
- `getDeckById(id)` — Full deck with boards

### Archidekt (via Vite proxy `/api/archidekt` → `archidekt.com`)
- `getPopularDecks(format, page)` — Popular decks (uses numeric format IDs)
- `getDeckById(id)` — Full deck with card categories

### Gatherer (via Vite proxy `/api/gatherer` → `gatherer.wizards.com`)
- `getCardFromGatherer(name)` — Fallback lookup using RSC flight response format
- `getCardsFromGatherer(names[])` — Batch (parallel batches of 5)

## Key UI Patterns

### Card Grid with Loupe
Both Dashboard and Collection use the same pattern:
- `CardGrid` component with custom `renderCard` prop
- Cards wrapped in `.cardWrapper` with `data-rarity` for colored borders (common=gray, uncommon=silver, rare=gold, mythic=orange)
- Hover loupe: fixed-position large card preview following mouse cursor (enabled when `gridColumns >= 6`)
- Size slider: range input controlling grid columns (2–10), inverted so right = bigger

### Import Workflow
Multi-step state machine: `input → parsing → preview → resolving → resolved → importing → done`. Card names cleaned of set codes, collector numbers, foil indicators, bracket tags, and back-face names before Scryfall batch lookup.

### Deck Generation (3 modes)
1. **Best Possible**: Scryfall queries per archetype slot + meta frequency ranking
2. **Collection Only**: Same scoring but restricted to user's cards
3. **Budget Smart**: Start with ideal deck, swap expensive cards for budget alternatives or owned cards

### Theme Classification
16 themes defined with regex patterns on oracle text + keyword matching: lifegain, mill, tokens, counters, ramp, removal, draw, aggro, control, tribal, graveyard, artifacts, enchantments, lands-matter, storm, voltron.

## Theming

Light/dark mode via CSS custom properties on `[data-theme]` attribute. Persisted to `localStorage`. Falls back to `prefers-color-scheme` media query. Applied both in `useUIStore` init and via `useEffect` in `App.jsx`.

Key variables: `--bg`, `--bg-elevated`, `--bg-card`, `--text`, `--text-secondary`, `--text-heading`, `--accent` (purple), `--border`, `--shadow`, `--success`, `--error`, `--info`, `--warning`.
