# Collection Page Redesign — Session Log

*Date: March 15, 2026*

This document records all changes made to the Collection page and supporting code during this development session. Use this as a reference for what was built, why, and how the pieces fit together.

---

## Summary of Changes

The Collection page was transformed from a simple vertical card list into a full-featured three-panel collection browser with drag-and-drop deck building, advanced filtering, and an interactive card grid.

---

## Bugs Fixed

### 1. Grid View Not Rendering
**Problem**: `VirtuosoGrid` (from `react-virtuoso`) was styled with `height: '100%'` but no ancestor had a concrete pixel height. The grid collapsed to 0px.

**Fix**: Replaced `VirtuosoGrid` with a plain CSS Grid in `CardGrid.jsx`. The existing `CardGrid.module.css` already had responsive `grid-template-columns` via media queries. Added an optional `columns` prop that applies an inline `gridTemplateColumns` override when provided (for the size slider), preserving backward compatibility for other consumers.

**Files**: `src/components/card/CardGrid.jsx`, `src/components/card/CardGrid.module.css`

### 2. Collection Card Images Not Loading
**Problem**: Collection entries stored in Dexie only had `scryfallId`, `name`, `quantity`, etc. — no `imageUris`. The `CardImage` component had no URL to display.

**Fix**:
- `useCollectionStore.loadCollection()` now enriches every collection entry from the Scryfall card cache (`db.cards`) by `scryfallId`, attaching: `imageUris`, `typeLine`, `cmc`, `rarity`, `manaCost`, `oracleText`, `legalities`, `keywords`, `prices`, `colors`, `colorIdentity`.
- `useCollectionStore.addCards()` now stores `imageUris` in the collection record.
- `useImport.confirmImport()` and `ScannerPage.handleAddAllToCollection()` now pass `imageUris` through when creating collection entries.

**Files**: `src/stores/useCollectionStore.js`, `src/hooks/useImport.js`, `src/routes/ScannerPage.jsx`

---

## Features Added

### 3. Hover Magnification (Loupe)
Ported from `ImportPreview.jsx`. When cards are small enough (grid columns >= 6, ~45% of slider range), hovering shows a 280px fixed-position card preview following the cursor. Shows the large Scryfall image with card name overlay. Repositions to avoid viewport edges.

Works in both grid and list views. Disabled when cards are large enough to read directly.

### 4. Card Size Slider
Range input (2–10 columns) in the controls bar. Inverted so moving right = bigger cards. Passes `columns` prop to `CardGrid` which applies inline `gridTemplateColumns`. Hidden on mobile via media query.

### 5. MTG-Specific Filters (Multi-Select)
All filters use `Set` state and `toggleSet()` helper for multi-select. Each pill button toggles independently.

| Filter | Logic | Source Field |
|--------|-------|-------------|
| Color (WUBRG) | AND — all selected colors must be in card's identity | `colorIdentity` / `colors` |
| Type (Creature, Instant, etc.) | OR — matches any selected type | `typeLine` (substring match) |
| CMC (0–5, 6+) | OR — matches any selected cost | `cmc` |
| Rarity (C/U/R/M) | OR — matches any selected rarity | `rarity` |

Rarity pills have color-coded active states (gray, silver, gold, orange).

### 6. Sort Dropdown
Dropdown next to search bar with options: Name, CMC, Price, Rarity, Color Identity, Quantity, Type, Set (each asc/desc). Type sort uses a defined order: Creature > Planeswalker > Instant > Sorcery > Artifact > Enchantment > Land > Battle, with alphabetical tiebreaker.

### 7. Enhanced List View
Table layout with columns: Name, Type, Mana (rendered as colored `ManaSymbol` components), Set, Rarity (colored dot), Qty (+/- buttons), Price. Rows are draggable and hoverable (loupe works here too). Responsive: hides Type, Set, Rarity columns on mobile.

### 8. Quantity Badge on Grid Cards
Each card in the grid shows a `3x` badge in the bottom-right corner — dark semi-transparent background, white text, `font-variant-numeric: tabular-nums`.

### 9. Rarity-Colored Card Borders
Cards in the grid have a `data-rarity` attribute. CSS `::after` pseudo-element provides a colored border: common (#6b7280), uncommon (#717D8A), rare (#C7A44E), mythic (#D35400). Border thickens to 2px on hover.

### 10. Rounded Card Corners
`.cardWrapper` has `border-radius: 5% / 3.5%` with `overflow: hidden` to clip the image to the shape of a real MTG card.

### 11. Card Detail Modal (Full Data)
Clicking any collection card opens the same `CardDetail` component used in import preview. Required enriching collection entries with `legalities` and `keywords` from the Scryfall cache (previously missing).

### 12. Three-Panel Horizontal Layout
The page is now a flexbox row filling the viewport height:
- **Left panel** — Deck Builder (toggled independently)
- **Center** — Collection browser with search, sort, filters, grid/list
- **Right panel** — Advanced Filters (toggled independently)

Each panel has its own toggle button in the header. The center panel scrolls independently.

### 13. Deck Builder (Left Panel — Drag & Drop)
- Drop zone accepts cards dragged from the grid or list view
- HTML5 drag-and-drop: `onDragStart` serializes card data as JSON, `onDrop` parses and adds to deck state
- `dragEnter`/`dragLeave` counter pattern prevents flicker when hovering over child elements
- Duplicate drops increment quantity and trigger a pulse animation on the existing entry
- Deck name input + total card count display
- Each entry shows: thumbnail, name, mana icons, quantity, remove (-) button
- Save Deck (persists to `useDeckStore`) / Clear buttons
- **Saved Decks section**: Lists all existing decks from the store with name, format, card count. Click arrow to load a deck back into the builder for editing.

### 14. Advanced Filters (Right Panel)

#### Keywords
- 17 common evergreen abilities shown by default (Flying, Lifelink, Deathtouch, etc.)
- "Show all" expands to 170+ keywords from MTG Comprehensive Rules sections 701 (keyword actions) and 702 (keyword abilities)
- AND logic: all selected keywords must match (via `keywords` array + `oracleText` substring)

Full keyword list sourced from: MTG Comprehensive Rules (`/home/weelecht/Desktop/Jamie-MTG/MTG_Comprehensive_Rules.md`), Wikipedia list, and Scryfall catalogs.

#### Strategy Themes
16 themes from `themeAnalyzer.js`: Lifegain, Mill, Tokens, +1/+1 Counters, Ramp, Removal, Card Draw, Aggro, Control, Tribal, Graveyard, Artifacts, Enchantments, Lands Matter, Storm, Voltron.

OR logic: matches any selected theme. Uses regex patterns on oracle text + keyword matching (memoized per card).

#### Subtypes
- Dynamically extracted from the user's collection by parsing `typeLine` (everything after the em-dash)
- Covers ALL subtype categories: creature types (Human, Elf, Dragon...), land types (Forest, Desert...), artifact types (Equipment, Vehicle...), enchantment types (Aura, Saga...), spell types (Adventure, Trap...), planeswalker types
- Searchable input to filter the pill list
- Sorted by frequency (most common types first), shows up to 60 with "+N more" indicator
- Multi-word subtypes (Time Lord, Assembly-Worker, Power-Plant) handled via known-set pre-extraction
- OR logic: matches any selected subtype (substring match on type line)

Official subtype counts per Scryfall catalogs: 327 creature types, 18 land types, 19 artifact types, 12 enchantment types, 91 planeswalker types, 6 spell types, 1 battle type (Siege).

### 15. Pulse Animation for Duplicate Drops
When dragging a card that already exists in the deck builder, the existing entry's border pulses with an accent-colored glow (0.5s `@keyframes deckPulse`). Implemented via `pulseName` state that's set on duplicate drop and cleared after 600ms.

---

## CSS Architecture Notes

- The Collection page breaks out of AppShell's `max-width: 1200px` for the full-width horizontal layout
- `pageLayout` uses `height: calc(100dvh - var(--nav-height) - 32px)` to fill viewport
- On mobile (< 768px): stacks vertically, sidebar goes on top, hides size slider, list view hides some columns
- On tablet (< 900px): sidebars shrink to 240px
- Card wrapper uses `cursor: grab` / `cursor: grabbing` for drag feedback
- Loupe uses `position: fixed` with viewport-edge detection

---

## Data Flow for Drag & Drop

1. `onDragStart` on card wrapper: `e.dataTransfer.setData('application/json', JSON.stringify({scryfallId, name, manaCost, typeLine, imageUris, rarity, cmc}))`
2. `onDragOver` on drop zone: `e.preventDefault()` + `e.dataTransfer.dropEffect = 'copy'`
3. `onDragEnter`/`onDragLeave` with counter ref to maintain highlight state
4. `onDrop`: parse JSON, check if card already exists in `deckCards` state
   - Exists: increment quantity, set `pulseName` for animation
   - New: append with `quantity: 1`
5. Save: `useDeckStore.saveUserDeck()` persists to Dexie

---

## Files Modified

| File | Changes |
|------|---------|
| `src/components/card/CardGrid.jsx` | Replaced VirtuosoGrid with plain CSS grid, added `columns` prop |
| `src/components/card/CardGrid.module.css` | Kept responsive media queries as fallback |
| `src/stores/useCollectionStore.js` | Full enrichment from Scryfall cache on load, store imageUris on add |
| `src/hooks/useImport.js` | Pass imageUris through import pipeline |
| `src/routes/ScannerPage.jsx` | Pass imageUris through scanner pipeline |
| `src/routes/CollectionPage.jsx` | Complete rewrite — three-panel layout, all filters, drag-and-drop, loupe, deck builder |
| `src/routes/CollectionPage.module.css` | Complete rewrite — horizontal layout, all new component styles |
