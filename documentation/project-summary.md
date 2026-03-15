# Jamie MTG - Project Summary

## Overview

Jamie MTG is a Magic: The Gathering deck builder and collection manager built as a React 19 SPA with Vite 6. It allows players to import card collections, browse meta decks, match decks against owned cards, auto-generate decks by theme, and scan cards via camera.

---

## Technology Stack

| Concern | Choice |
|---------|--------|
| Framework | React 19 + Vite 6 |
| Routing | react-router v7 (lazy-loaded routes) |
| State | Zustand (3 stores: UI, Collection, Deck) |
| Storage | Dexie (IndexedDB) for cards, collection, decks |
| CSV parsing | PapaParse |
| Fuzzy search | Fuse.js |
| Virtualized lists | react-virtuoso |
| OCR | tesseract.js (lazy-loaded, optional) |
| Styling | CSS Modules with CSS custom properties for theming |

---

## Architecture

### File Structure

```
src/
  App.jsx                       # Router + AppShell layout
  main.jsx                      # Entry point (BrowserRouter)
  index.css                     # Global theme variables + reset

  routes/
    Dashboard.jsx               # Home: search, quick actions, collection stats
    CollectionPage.jsx          # Grid/list view with filters, drag-to-deck, loupe
    MetaDecksPage.jsx           # Browse Moxfield/Archidekt decks by format
    DeckDetailPage.jsx          # Single deck with ownership overlay
    DeckBuilderPage.jsx         # Theme-based auto deck generation
    ScannerPage.jsx             # Camera card scanning (OCR)
    ImportPage.jsx              # Text/CSV import wizard with contact sheet

  components/
    layout/  AppShell, NavBar, BottomTabs
    card/    CardImage, CardGrid, CardDetail, ManaSymbol
    deck/    DeckCard, DeckList, DeckMatchBadge
    import/  TextImportArea, CsvUploader, ImportPreview
    scanner/ CameraViewfinder, ScanResultsList
    shared/  Button, Modal, SearchInput, LoadingSpinner, Toast

  stores/
    useUIStore.js               # Theme, toasts, modals, search
    useCollectionStore.js       # Card collection + Dexie sync
    useDeckStore.js             # Meta decks, user decks, filters

  services/
    api/
      scryfall.js               # Card search, batch lookup, printings, cache
      moxfield.js               # Meta deck fetching (via proxy)
      archidekt.js              # Meta deck fetching (via proxy)
      gatherer.js               # Wizards Gatherer (non-functional, kept as reference)
      rateLimiter.js            # Token bucket for Scryfall (10 req/s)
    db/database.js              # Dexie schema
    parsers/
      cardListParser.js         # "4x Card Name" format parser
      csvParser.js              # CSV via PapaParse with BOM stripping
      formatDetector.js         # Auto-detect CSV vs text
    scanner/
      cameraManager.js, ocrEngine.js, cardMatcher.js
    matching/
      deckMatcher.js            # Collection vs deck comparison
      purchaseSuggester.js      # Missing cards + prices
      themeAnalyzer.js          # Card theme classification + deck builder

  hooks/
    useCardSearch.js            # Debounced Scryfall search
    useDeckMatch.js             # Deck ownership matching
    useImport.js                # Multi-step import workflow
    useCamera.js                # Camera stream management

  utils/
    constants.js, cardUtils.js, formatters.js
```

### Data Flow

1. **Import**: Text/CSV paste -> parser -> Scryfall batch `/cards/collection` (75 per request) -> contact sheet preview -> confirm -> Dexie collection
2. **Collection**: Dexie -> Zustand store -> CardGrid with virtualization + loupe hover
3. **Deck matching**: Collection (by oracleId + name fallback) vs deck mainboard/sideboard
4. **Meta decks**: Moxfield/Archidekt APIs via Vite proxy -> Dexie cache -> deck store

---

## API Integrations

### Scryfall (Primary)
- **Base URL**: `https://api.scryfall.com` (CORS allowed, no proxy needed)
- **Rate limit**: 10 req/s via token bucket rate limiter
- **Endpoints used**:
  - `GET /cards/search` - full text search + printings (`unique:prints`)
  - `GET /cards/named` - exact/fuzzy single card lookup
  - `GET /cards/autocomplete` - typeahead suggestions
  - `POST /cards/collection` - batch lookup by name (75 per request)
  - `GET /cards/{id}` - by Scryfall UUID
  - `GET /cards/random` - random card
- **Caching**: All cards cached in IndexedDB with 7-day TTL
- **Data shape**: Normalized to `{ scryfallId, oracleId, name, manaCost, cmc, typeLine, oracleText, colors, colorIdentity, keywords, set, rarity, imageUris, prices, legalities }`

### Wizards Gatherer (Non-functional)
- **Status**: Implemented but not working - returns 500/403 errors
- **Reason**: Uses Next.js Server Actions requiring session-specific `Next-Action` header that changes per deployment
- **Kept**: `gatherer.js` service file exists as reference but is not imported anywhere
- **Proxy**: `/api/gatherer` -> `https://gatherer.wizards.com` in vite.config.js

### Moxfield / Archidekt
- **Proxied**: Via Vite dev server to bypass CORS
  - `/api/moxfield` -> `https://api2.moxfield.com`
  - `/api/archidekt` -> `https://archidekt.com`
- **Production**: Would need Cloudflare Worker or Netlify Function

---

## Key Features Implemented

### Import System
- **Input formats**: Plain text (`4x Card Name`), CSV (with BOM stripping)
- **Name cleaning**: Strips `(set) number`, `[tags]`, `^ownership^`, `*foil*`, `// back face`
- **Batch resolution**: Scryfall `/cards/collection` endpoint (100 cards = 2 requests instead of 100)
- **Contact sheet**: All resolved cards displayed in viewport-fitted grid with:
  - Dynamic column count based on card count and viewport
  - Diagonal sweep animation (`row + col` delay)
  - Hover magnification loupe (280px floating preview)
  - Click to open full card detail modal

### Card Detail Modal
- Full card image + metadata (mana cost, type, oracle text, P/T, flavor)
- Price display (USD normal + foil)
- Format legalities grid
- **Editions browser**: Fetches all printings via `!"name" unique:prints`, shows scrollable thumbnail row, click to switch active printing
- **Add to Collection**: Quantity selector + add button directly from modal

### Collection Management
- Grid view with adjustable card size slider
- List view with sortable columns
- Filters: color identity, rarity, card type, subtype search
- Drag-and-drop to deck builder panel
- Hover loupe (activates when cards are small)
- CSV export
- Rarity-colored borders on card thumbnails

### Deck Builder
- Auto-generate decks by theme + colors + format
- 16 themes: lifegain, mill, tokens, counters, ramp, removal, draw, aggro, control, tribal, graveyard, artifacts, enchantments, lands-matter, storm, voltron
- Pre-bucketed CMC curve balancing
- Commander singleton rule enforcement
- Drag-and-drop deck building from collection

---

## Bugs Fixed

| Bug | Fix |
|-----|-----|
| Stale closures in useImport resolveCards/confirmImport | Added stateRef pattern |
| `window.location` killing SPA state | Replaced with `useNavigate()` |
| Loading stuck on cleared search | Reset loading when query < 2 chars |
| Commander singleton rule broken (OR vs AND) | Fixed filter logic |
| Cards without oracleId never match | Added `collectionByName` fallback |
| Moxfield/Archidekt missing oracleId | Added oracle_id extraction |
| CSV BOM not stripped | Strip U+FEFF before PapaParse |
| Scanner capture enabled without OCR | Disabled button when `!ocrAvailable` |
| Sideboard ownership always 100% | Now checks missingCards like mainboard |
| Card names with export suffixes not cleaned | Multi-layer regex: `^tags^`, `[brackets]`, `*foil*`, `(set) num`, `// back face` |
| Split/DFC cards not found | Strip `// back face` from names before Scryfall lookup |
| Error objects rendered as React children | Fixed to render `e.name: e.error` string |
| Import preview never showing | Fixed step `'preview'` -> `'resolved'` mismatch |

---

## Performance Optimizations

| Optimization | Impact |
|-------------|--------|
| Scryfall batch `/cards/collection` | 100 cards: 100 requests -> 2 requests |
| Pre-bucketed CMC in deck builder | O(n) vs O(n^2) pool scanning |
| `classifyCard` memoization | 8000+ regex matches cached after first pass |
| `getFilteredDecks` wrapped in useMemo | No recompute on every render |
| `getCollectionByName` in store | Name-based fallback matching for deckMatcher |

---

## Theming

- CSS custom properties on `:root` / `[data-theme='light']` / `[data-theme='dark']`
- Toggle stored in localStorage, respects system preference on first visit
- Key variables: `--bg`, `--bg-elevated`, `--bg-card`, `--text`, `--text-heading`, `--accent`, `--border`, `--success`, `--error`
- Card backgrounds use `var(--bg)` to match site background in both themes
- Card border color: MTG black border `#171314` (now `var(--bg)`)

---

## UI Design Decisions

- **Hard corners**: No border-radius on cards, buttons, inputs, modals, toasts (except mana symbols which stay circular per MTG convention)
- **Compact spacing**: Tight gaps, small fonts, space-efficient layouts
- **Contact sheet**: Cards fit entirely within viewport, no scroll, columns auto-calculated
- **Rarity borders**: Cards in collection/search get colored borders (common gray, uncommon silver, rare gold, mythic orange)
- **Loupe**: Hover magnification when card grid is dense (6+ columns)
- **Diagonal animation**: Contact sheet cards animate in with `row + col` stagger delay

---

## CORS Strategy

- **Dev**: Vite proxy in `vite.config.js` for Moxfield, Archidekt, Gatherer
- **Scryfall**: CORS allowed natively, no proxy needed
- **Production**: Would need Cloudflare Worker or Netlify Function as proxy

---

## Known Limitations

- Gatherer API (gatherer.wizards.com) does not work - requires Next.js session tokens
- Moxfield/Archidekt proxies only work in dev mode
- OCR scanning requires `npm install tesseract.js` (not included by default, ~15MB)
- No user authentication / multi-user support
- Collection stored in browser IndexedDB only (no cloud sync)
