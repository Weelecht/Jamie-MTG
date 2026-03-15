import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router'
import SearchInput from '../components/shared/SearchInput'
import CardGrid from '../components/card/CardGrid'
import CardDetail from '../components/card/CardDetail'
import ManaSymbol from '../components/card/ManaSymbol'
import Modal from '../components/shared/Modal'
import Button from '../components/shared/Button'
import CardImage from '../components/card/CardImage'
import { useCollectionStore } from '../stores/useCollectionStore'
import { useDeckStore } from '../stores/useDeckStore'
import { useUIStore } from '../stores/useUIStore'
import { classifyCard, getThemes } from '../services/matching/themeAnalyzer'
import { COLOR_MAP, MANA_COLORS } from '../utils/constants'
import styles from './CollectionPage.module.css'

const CARD_ASPECT = 680 / 488

const CARD_TYPES = [
  'Creature', 'Instant', 'Sorcery', 'Enchantment',
  'Artifact', 'Land', 'Planeswalker', 'Battle',
]

const CMC_VALUES = [0, 1, 2, 3, 4, 5, '6+']

const RARITIES = [
  { key: 'common', label: 'C' },
  { key: 'uncommon', label: 'U' },
  { key: 'rare', label: 'R' },
  { key: 'mythic', label: 'M' },
]

// Common keyword abilities shown first, then all others alphabetically
const KEYWORD_ABILITIES_COMMON = [
  'Flying', 'Lifelink', 'Deathtouch', 'Trample', 'Haste',
  'First Strike', 'Double Strike', 'Vigilance', 'Reach', 'Menace',
  'Flash', 'Hexproof', 'Indestructible', 'Ward', 'Defender',
  'Prowess', 'Flashback', 'Cycling',
]

const KEYWORD_ABILITIES_ALL = [
  // Evergreen & common
  ...KEYWORD_ABILITIES_COMMON,
  // Keyword abilities (comprehensive rules 702)
  'Absorb', 'Affinity', 'Afflict', 'Afterlife', 'Aftermath', 'Amplify',
  'Annihilator', 'Ascend', 'Assist', 'Aura Swap', 'Awaken', 'Backup',
  'Banding', 'Bargain', 'Battle Cry', 'Bestow', 'Blitz', 'Bloodthirst',
  'Boast', 'Bushido', 'Buyback', 'Cascade', 'Casualty', 'Champion',
  'Changeling', 'Cipher', 'Cleave', 'Companion', 'Compleated', 'Conspire',
  'Convoke', 'Craft', 'Crew', 'Cumulative Upkeep', 'Dash', 'Decayed',
  'Delve', 'Demonstrate', 'Dethrone', 'Devoid', 'Devour', 'Disguise',
  'Disturb', 'Dredge', 'Echo', 'Embalm', 'Emerge', 'Enchant', 'Encore',
  'Enlist', 'Entwine', 'Epic', 'Equip', 'Escalate', 'Escape', 'Eternalize',
  'Evoke', 'Evolve', 'Exalted', 'Exploit', 'Extort', 'Fabricate', 'Fading',
  'Fear', 'Flanking', 'Forecast', 'Foretell', 'For Mirrodin!', 'Fortify',
  'Freerunning', 'Frenzy', 'Fuse', 'Gift', 'Graft', 'Gravestorm',
  'Haunt', 'Hidden Agenda', 'Hideaway', 'Horsemanship', 'Impending',
  'Improvise', 'Infect', 'Ingest', 'Intimidate', 'Jump-Start', 'Kicker',
  'Landwalk', 'Level Up', 'Living Metal', 'Living Weapon', 'Madness',
  'Melee', 'Mentor', 'Miracle', 'Modular', 'Morph', 'Mutate', 'Myriad',
  'Ninjutsu', 'Offering', 'Offspring', 'Outlast', 'Overload', 'Partner',
  'Persist', 'Phasing', 'Plot', 'Poisonous', 'Protection', 'Prototype',
  'Provoke', 'Prowl', 'Rampage', 'Ravenous', 'Read Ahead', 'Rebound',
  'Reconfigure', 'Recover', 'Reinforce', 'Renown', 'Replicate', 'Retrace',
  'Riot', 'Ripple', 'Saddle', 'Scavenge', 'Shadow', 'Shroud', 'Skulk',
  'Soulbond', 'Soulshift', 'Spectacle', 'Splice', 'Split Second', 'Spree',
  'Squad', 'Storm', 'Sunburst', 'Surge', 'Suspend', 'Toxic', 'Training',
  'Transfigure', 'Transmute', 'Tribute', 'Umbra Armor', 'Undaunted',
  'Undying', 'Unearth', 'Unleash', 'Vanishing', 'Wither',
  // Keyword actions (comprehensive rules 701)
  'Adapt', 'Amass', 'Bolster', 'Cloak', 'Connive', 'Convert', 'Discover',
  'Exert', 'Explore', 'Fateseal', 'Fight', 'Forage', 'Goad', 'Incubate',
  'Investigate', 'Learn', 'Manifest', 'Mill', 'Monstrosity', 'Populate',
  'Proliferate', 'Scry', 'Support', 'Surveil', 'Suspect', 'Transform',
  'Venture into the Dungeon',
].filter((v, i, a) => a.indexOf(v) === i) // deduplicate

const STRATEGY_THEMES = getThemes()

function getLargeUri(card) {
  const uris = card?.imageUris ?? card?.image_uris
  const faces = card?.card_faces ?? card?.cardFaces
  if (uris?.large) return uris.large
  if (uris?.normal) return uris.normal
  if (faces?.[0]) {
    const fu = faces[0].image_uris ?? faces[0].imageUris
    return fu?.large ?? fu?.normal ?? null
  }
  return null
}

function getSmallUri(card) {
  const uris = card?.imageUris ?? card?.image_uris
  if (uris?.small) return uris.small
  if (uris?.normal) return uris.normal
  return null
}

function parseManaIcons(manaCost) {
  if (!manaCost) return null
  const matches = manaCost.match(/\{([^}]+)\}/g)
  if (!matches) return null
  return matches.map((m, i) => (
    <ManaSymbol key={i} symbol={m.replace(/[{}]/g, '')} size="sm" />
  ))
}

function truncateType(typeLine) {
  if (!typeLine) return '—'
  const dashIdx = typeLine.indexOf('—')
  const main = dashIdx > 0 ? typeLine.slice(0, dashIdx).trim() : typeLine
  return main.length > 24 ? main.slice(0, 22) + '...' : main
}

function toggleSet(prev, value) {
  const next = new Set(prev)
  if (next.has(value)) next.delete(value)
  else next.add(value)
  return next
}

export default function CollectionPage() {
  const navigate = useNavigate()
  const cards = useCollectionStore((s) => s.cards)
  const stats = useCollectionStore((s) => s.stats)
  const loading = useCollectionStore((s) => s.loading)
  const loadCollection = useCollectionStore((s) => s.loadCollection)
  const updateQuantity = useCollectionStore((s) => s.updateQuantity)
  const removeCard = useCollectionStore((s) => s.removeCard)
  const exportCsv = useCollectionStore((s) => s.exportCsv)
  const savedDecks = useDeckStore((s) => s.decks)
  const saveUserDeck = useDeckStore((s) => s.saveUserDeck)
  const loadCachedDecks = useDeckStore((s) => s.loadCachedDecks)
  const addToast = useUIStore((s) => s.addToast)

  // Filters
  const [search, setSearch] = useState('')
  const [selectedCard, setSelectedCard] = useState(null)
  const [colorFilter, setColorFilter] = useState(new Set())
  const [typeFilter, setTypeFilter] = useState(new Set())
  const [cmcFilter, setCmcFilter] = useState(new Set())
  const [rarityFilter, setRarityFilter] = useState(new Set())
  const [keywordFilter, setKeywordFilter] = useState(new Set())
  const [strategyFilter, setStrategyFilter] = useState(new Set())
  const [subtypeFilter, setSubtypeFilter] = useState(new Set())
  const [subtypeSearch, setSubtypeSearch] = useState('')
  const [sortBy, setSortBy] = useState('name-asc')
  const [viewMode, setViewMode] = useState('grid')
  const [gridColumns, setGridColumns] = useState(5)
  const [hovered, setHovered] = useState(null)
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 })

  // Panels
  const [deckOpen, setDeckOpen] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [showAllKeywords, setShowAllKeywords] = useState(false)

  // Deck builder
  const [deckCards, setDeckCards] = useState([])
  const [pulseName, setPulseName] = useState(null)
  const [deckName, setDeckName] = useState('')
  const [dragOver, setDragOver] = useState(false)

  useEffect(() => {
    loadCollection()
    loadCachedDecks()
  }, [loadCollection, loadCachedDecks])

  // Known multi-word subtypes that need special parsing
  const MULTI_WORD_SUBTYPES = new Set([
    'Time Lord', 'Power-Plant', 'Assembly-Worker',
  ])

  // Extract all subtypes from the collection (e.g. "Human", "Elf", "Dinosaur")
  const availableSubtypes = useMemo(() => {
    const counts = new Map()
    for (const c of Object.values(cards)) {
      const tl = c.typeLine ?? ''
      const dashIdx = tl.indexOf('—')
      if (dashIdx < 0) continue
      let remainder = tl.slice(dashIdx + 1).trim()
      // Check for known multi-word subtypes first
      for (const mw of MULTI_WORD_SUBTYPES) {
        if (remainder.includes(mw)) {
          counts.set(mw, (counts.get(mw) ?? 0) + 1)
          remainder = remainder.replace(mw, '').trim()
        }
      }
      // Split remaining by whitespace for single-word subtypes
      for (const st of remainder.split(/\s+/)) {
        const clean = st.trim()
        if (clean) counts.set(clean, (counts.get(clean) ?? 0) + 1)
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }))
  }, [cards])

  const filteredSubtypes = useMemo(() => {
    if (!subtypeSearch) return availableSubtypes
    const q = subtypeSearch.toLowerCase()
    return availableSubtypes.filter((s) => s.name.toLowerCase().includes(q))
  }, [availableSubtypes, subtypeSearch])

  const hasActiveFilters = colorFilter.size > 0 || typeFilter.size > 0 || cmcFilter.size > 0 || rarityFilter.size > 0 || keywordFilter.size > 0 || strategyFilter.size > 0 || subtypeFilter.size > 0

  const cardList = useMemo(() => {
    let list = Object.values(cards)
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((c) => c.name.toLowerCase().includes(q))
    }
    if (colorFilter.size > 0) {
      list = list.filter((c) => {
        const identity = c.colorIdentity ?? c.colors ?? []
        return [...colorFilter].every((col) => identity.includes(col))
      })
    }
    if (typeFilter.size > 0) {
      list = list.filter((c) => {
        const tl = (c.typeLine ?? '').toLowerCase()
        return [...typeFilter].some((t) => tl.includes(t.toLowerCase()))
      })
    }
    if (cmcFilter.size > 0) {
      list = list.filter((c) => {
        const cmc = c.cmc ?? 0
        return [...cmcFilter].some((v) => (v === '6+' ? cmc >= 6 : cmc === v))
      })
    }
    if (rarityFilter.size > 0) {
      list = list.filter((c) => rarityFilter.has(c.rarity))
    }
    if (keywordFilter.size > 0) {
      list = list.filter((c) => {
        const kw = (c.keywords ?? []).map((k) => k.toLowerCase())
        const oracle = (c.oracleText ?? '').toLowerCase()
        return [...keywordFilter].every(
          (f) => kw.includes(f.toLowerCase()) || oracle.includes(f.toLowerCase()),
        )
      })
    }
    if (strategyFilter.size > 0) {
      list = list.filter((c) => {
        const themes = classifyCard(c)
        return [...strategyFilter].some((s) => themes.includes(s))
      })
    }
    if (subtypeFilter.size > 0) {
      list = list.filter((c) => {
        const tl = c.typeLine ?? ''
        const dashIdx = tl.indexOf('—')
        if (dashIdx < 0) return false
        const subtypePart = tl.slice(dashIdx + 1).toLowerCase()
        return [...subtypeFilter].some((f) => subtypePart.includes(f.toLowerCase()))
      })
    }
    return list
  }, [cards, search, colorFilter, typeFilter, cmcFilter, rarityFilter, keywordFilter, strategyFilter, subtypeFilter])

  const cardDisplayList = useMemo(() => {
    const RARITY_ORDER = { common: 0, uncommon: 1, rare: 2, mythic: 3, special: 4 }
    const TYPE_ORDER = { creature: 0, planeswalker: 1, instant: 2, sorcery: 3, artifact: 4, enchantment: 5, land: 6, battle: 7 }

    function typeRank(typeLine) {
      const tl = (typeLine ?? '').toLowerCase()
      for (const [t, rank] of Object.entries(TYPE_ORDER)) {
        if (tl.includes(t)) return rank
      }
      return 99
    }

    const list = cardList.map((entry) => ({
      ...entry,
      collectionId: entry.id,
      collectionQuantity: entry.quantity,
    }))
    const [key, dir] = sortBy.split('-')
    const asc = dir === 'asc' ? 1 : -1
    list.sort((a, b) => {
      switch (key) {
        case 'name': return asc * a.name.localeCompare(b.name)
        case 'cmc': return asc * ((a.cmc ?? 0) - (b.cmc ?? 0))
        case 'price': return asc * ((a.price ?? 0) - (b.price ?? 0))
        case 'rarity': return asc * ((RARITY_ORDER[a.rarity] ?? -1) - (RARITY_ORDER[b.rarity] ?? -1))
        case 'color': return asc * ((a.colorIdentity ?? []).join('')).localeCompare((b.colorIdentity ?? []).join(''))
        case 'quantity': return asc * ((a.quantity ?? 0) - (b.quantity ?? 0))
        case 'type': {
          const diff = typeRank(a.typeLine) - typeRank(b.typeLine)
          return diff !== 0 ? asc * diff : a.name.localeCompare(b.name)
        }
        case 'set': return asc * (a.set ?? '').localeCompare(b.set ?? '')
        default: return 0
      }
    })
    return list
  }, [cardList, sortBy])

  // Deck stats
  const deckTotal = useMemo(() => deckCards.reduce((s, c) => s + c.quantity, 0), [deckCards])

  const handleExport = useCallback(async () => {
    const csv = await exportCsv()
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'mtg-collection.csv'
    a.click()
    URL.revokeObjectURL(url)
    addToast('Collection exported!', 'success')
  }, [exportCsv, addToast])

  const handleQuantityChange = useCallback((id, newQty) => {
    if (newQty <= 0) removeCard(id)
    else updateQuantity(id, newQty)
  }, [updateQuantity, removeCard])

  const clearFilters = useCallback(() => {
    setColorFilter(new Set())
    setTypeFilter(new Set())
    setCmcFilter(new Set())
    setRarityFilter(new Set())
    setKeywordFilter(new Set())
    setStrategyFilter(new Set())
    setSubtypeFilter(new Set())
    setSubtypeSearch('')
  }, [])

  // Loupe
  const handleMouseMove = useCallback((e) => { setMousePos({ x: e.clientX, y: e.clientY }) }, [])
  const handleMouseEnter = useCallback((card) => { setHovered(card) }, [])
  const handleMouseLeave = useCallback(() => { setHovered(null) }, [])

  const loupeStyle = useMemo(() => {
    if (!hovered) return { display: 'none' }
    const loupeW = 280
    const loupeH = loupeW * CARD_ASPECT
    let x = mousePos.x + 16
    let y = mousePos.y - loupeH / 2
    if (x + loupeW > window.innerWidth) x = mousePos.x - loupeW - 16
    if (y < 4) y = 4
    if (y + loupeH > window.innerHeight - 4) y = window.innerHeight - loupeH - 4
    return { display: 'block', left: x, top: y, width: loupeW, height: loupeH }
  }, [hovered, mousePos])

  const loupeEnabled = gridColumns >= 6

  // Drag start — serialize card data
  const handleDragStart = useCallback((e, card) => {
    e.dataTransfer.setData('application/json', JSON.stringify({
      scryfallId: card.scryfallId,
      oracleId: card.oracleId,
      name: card.name,
      manaCost: card.manaCost ?? '',
      typeLine: card.typeLine ?? '',
      imageUris: card.imageUris ?? null,
      rarity: card.rarity ?? '',
      cmc: card.cmc ?? 0,
    }))
    e.dataTransfer.effectAllowed = 'copy'
  }, [])

  const renderCardWithHover = useCallback(
    (card) => (
      <div
        className={styles.cardWrapper}
        data-rarity={card.rarity || undefined}
        draggable
        onDragStart={(e) => handleDragStart(e, card)}
        onClick={() => setSelectedCard(card)}
        onMouseEnter={loupeEnabled ? () => handleMouseEnter(card) : undefined}
        onMouseLeave={loupeEnabled ? handleMouseLeave : undefined}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setSelectedCard(card)
          }
        }}
      >
        <CardImage card={card} size="normal" />
        {(card.collectionQuantity || card.quantity || 0) > 0 && (
          <span className={styles.qtyBadge}>
            {card.collectionQuantity || card.quantity}x
          </span>
        )}
      </div>
    ),
    [handleMouseEnter, handleMouseLeave, loupeEnabled, handleDragStart],
  )

  // Slider
  const sliderValue = 12 - gridColumns
  const handleSliderChange = useCallback((e) => {
    const cols = 12 - Number(e.target.value)
    setGridColumns(cols)
    if (cols < 6) setHovered(null)
  }, [])

  // Deck drop zone handlers
  const handleDrop = useCallback((e) => {
    e.preventDefault()
    dragCounterRef.current = 0
    setDragOver(false)
    try {
      const data = JSON.parse(e.dataTransfer.getData('application/json'))
      if (!data.name) return
      setDeckCards((prev) => {
        const existing = prev.find((c) => c.scryfallId === data.scryfallId || c.name === data.name)
        if (existing) {
          // Pulse the existing entry
          setPulseName(existing.name)
          setTimeout(() => setPulseName(null), 600)
          return prev.map((c) =>
            c === existing ? { ...c, quantity: c.quantity + 1 } : c,
          )
        }
        return [...prev, { ...data, quantity: 1 }]
      })
    } catch { /* ignore invalid data */ }
  }, [])

  const dragCounterRef = useRef(0)

  const handleDragOver = useCallback((e) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
  }, [])

  const handleDragEnter = useCallback((e) => {
    e.preventDefault()
    dragCounterRef.current += 1
    setDragOver(true)
  }, [])

  const handleDragLeave = useCallback(() => {
    dragCounterRef.current -= 1
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0
      setDragOver(false)
    }
  }, [])

  const removeDeckCard = useCallback((name) => {
    setDeckCards((prev) => {
      const card = prev.find((c) => c.name === name)
      if (!card) return prev
      if (card.quantity > 1) {
        return prev.map((c) => c.name === name ? { ...c, quantity: c.quantity - 1 } : c)
      }
      return prev.filter((c) => c.name !== name)
    })
  }, [])

  const handleSaveDeck = useCallback(async () => {
    if (deckCards.length === 0) return
    await saveUserDeck({
      name: deckName || 'Untitled Deck',
      mainboard: deckCards,
      sideboard: [],
      format: 'casual',
      colors: [...new Set(deckCards.flatMap((c) => {
        const mc = c.manaCost ?? ''
        const found = []
        for (const color of ['W', 'U', 'B', 'R', 'G']) {
          if (mc.includes(color)) found.push(color)
        }
        return found
      }))],
    })
    addToast(`Deck "${deckName || 'Untitled Deck'}" saved!`, 'success')
    setDeckCards([])
    setDeckName('')
  }, [deckCards, deckName, saveUserDeck, addToast])

  const loadDeckIntoBuilder = useCallback((deck) => {
    setDeckCards((deck.mainboard ?? []).map((c) => ({
      scryfallId: c.scryfallId ?? null,
      oracleId: c.oracleId ?? null,
      name: c.name,
      manaCost: c.manaCost ?? '',
      typeLine: c.typeLine ?? '',
      imageUris: c.imageUris ?? null,
      rarity: c.rarity ?? '',
      cmc: c.cmc ?? 0,
      quantity: c.quantity ?? 1,
    })))
    setDeckName(deck.name ?? '')
    addToast(`Loaded "${deck.name}"`, 'info')
  }, [addToast])

  if (loading) {
    return <div className={styles.loading}>Loading collection...</div>
  }

  return (
    <div className={styles.pageLayout}>
      {/* ═══ Deck panel (left) ═══ */}
      {deckOpen && (
        <aside className={styles.sidebarLeft}>
          <div className={styles.panelTitle}>Deck Builder</div>
          <div className={styles.deckPanel}>
            <div className={styles.deckHeader}>
              <input
                type="text"
                className={styles.deckNameInput}
                value={deckName}
                onChange={(e) => setDeckName(e.target.value)}
                placeholder="Deck name..."
              />
              <span className={styles.deckCount}>{deckTotal}</span>
            </div>

            <div
              className={`${styles.dropZone} ${dragOver ? styles.dragOver : ''}`}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragEnter={handleDragEnter}
              onDragLeave={handleDragLeave}
            >
              {deckCards.length === 0 ? (
                <p className={styles.dropHint}>Drag cards here to build a deck</p>
              ) : (
                <div className={styles.deckList}>
                  {deckCards.map((card) => (
                    <div key={card.name} className={`${styles.deckEntry} ${pulseName === card.name ? styles.deckEntryPulse : ''}`}>
                      {getSmallUri(card) && (
                        <img className={styles.deckThumb} src={getSmallUri(card)} alt="" draggable={false} />
                      )}
                      <div className={styles.deckEntryInfo}>
                        <span className={styles.deckEntryName}>{card.name}</span>
                        <span className={styles.deckEntryMeta}>{parseManaIcons(card.manaCost)}</span>
                      </div>
                      <span className={styles.deckEntryQty}>{card.quantity}x</span>
                      <button className={styles.deckEntryRemove} onClick={() => removeDeckCard(card.name)} title="Remove one">-</button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {deckCards.length > 0 && (
              <div className={styles.deckActions}>
                <Button variant="primary" size="sm" onClick={handleSaveDeck}>Save Deck</Button>
                <Button variant="secondary" size="sm" onClick={() => { setDeckCards([]); setDeckName('') }}>Clear</Button>
              </div>
            )}
          </div>

          {/* Saved decks */}
          <div className={styles.savedDecks}>
            <div className={styles.savedDecksTitle}>Saved Decks</div>
            <div className={styles.savedDecksList}>
              {savedDecks.length === 0 ? (
                <p className={styles.savedDecksEmpty}>No saved decks yet</p>
              ) : (
                savedDecks.map((deck) => (
                  <div key={deck.id} className={styles.savedDeckRow}>
                    <div className={styles.savedDeckInfo}>
                      <span className={styles.savedDeckName}>{deck.name}</span>
                      <span className={styles.savedDeckMeta}>
                        {deck.format !== 'unknown' ? deck.format : ''}{deck.mainboard?.length ? ` \u00B7 ${deck.mainboard.reduce((s, c) => s + (c.quantity ?? 1), 0)} cards` : ''}
                      </span>
                    </div>
                    <button
                      className={styles.savedDeckLoad}
                      onClick={() => loadDeckIntoBuilder(deck)}
                      title="Load into builder"
                    >
                      &#8599;
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      )}

      {/* ═══ Main content (center) ═══ */}
      <div className={styles.main}>
        <header className={styles.header}>
          <h1>My Collection</h1>
          <div className={styles.headerActions}>
            <Button variant="secondary" size="sm" onClick={handleExport}>Export CSV</Button>
            <button
              className={`${styles.panelToggle} ${deckOpen ? styles.active : ''}`}
              onClick={() => setDeckOpen((v) => !v)}
              title={deckOpen ? 'Hide deck builder' : 'Show deck builder'}
            >
              &#9638;
            </button>
            <button
              className={`${styles.panelToggle} ${filtersOpen ? styles.active : ''}`}
              onClick={() => setFiltersOpen((v) => !v)}
              title={filtersOpen ? 'Hide filters' : 'Show filters'}
            >
              &#9698;
            </button>
          </div>
        </header>

        {stats.totalUnique > 0 && (
          <div className={styles.statsRow}>
            <span>{stats.totalCards} total</span>
            <span className={styles.dot} />
            <span>{stats.totalUnique} unique</span>
            <span className={styles.dot} />
            <span>${stats.estimatedValue.toFixed(2)}</span>
          </div>
        )}

        {/* Controls */}
        <div className={styles.controls}>
          <SearchInput placeholder="Search by card name..." onChange={setSearch} />
          <select className={styles.sortSelect} value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort by">
            <option value="name-asc">Name A–Z</option>
            <option value="name-desc">Name Z–A</option>
            <option value="cmc-asc">CMC Low–High</option>
            <option value="cmc-desc">CMC High–Low</option>
            <option value="price-desc">Price High–Low</option>
            <option value="price-asc">Price Low–High</option>
            <option value="rarity-desc">Rarity High–Low</option>
            <option value="rarity-asc">Rarity Low–High</option>
            <option value="color-asc">Color Identity</option>
            <option value="quantity-desc">Quantity High–Low</option>
            <option value="quantity-asc">Quantity Low–High</option>
            <option value="type-asc">Type A–Z</option>
            <option value="set-asc">Set A–Z</option>
          </select>
          {viewMode === 'grid' && (
            <div className={styles.sizeSlider}>
              <span className={styles.sizeIconSm}>&#9642;</span>
              <input type="range" min={2} max={10} value={sliderValue} onChange={handleSliderChange} aria-label="Card size" />
              <span className={styles.sizeIconLg}>&#9632;</span>
            </div>
          )}
          <div className={styles.viewToggle}>
            <button className={viewMode === 'grid' ? styles.active : ''} onClick={() => setViewMode('grid')} title="Grid view">&#9638;</button>
            <button className={viewMode === 'list' ? styles.active : ''} onClick={() => setViewMode('list')} title="List view">&#9776;</button>
          </div>
        </div>

        {/* Quick filters */}
        <div className={styles.filterBar}>
          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>Color</span>
            <div className={styles.filterPills}>
              {MANA_COLORS.map((c) => (
                <button key={c} className={`${styles.pill} ${colorFilter.has(c) ? styles.active : ''}`} onClick={() => setColorFilter((p) => toggleSet(p, c))} title={COLOR_MAP[c]}>{c}</button>
              ))}
            </div>
          </div>
          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>Type</span>
            <div className={styles.filterPills}>
              {CARD_TYPES.map((t) => (
                <button key={t} className={`${styles.pill} ${typeFilter.has(t) ? styles.active : ''}`} onClick={() => setTypeFilter((p) => toggleSet(p, t))}>{t}</button>
              ))}
            </div>
          </div>
          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>CMC</span>
            <div className={styles.filterPills}>
              {CMC_VALUES.map((v) => (
                <button key={v} className={`${styles.pill} ${cmcFilter.has(v) ? styles.active : ''}`} onClick={() => setCmcFilter((p) => toggleSet(p, v))}>{v}</button>
              ))}
            </div>
          </div>
          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>Rarity</span>
            <div className={styles.filterPills}>
              {RARITIES.map(({ key, label }) => (
                <button key={key} className={`${styles.pill} ${styles[`rarity_${key}`]} ${rarityFilter.has(key) ? styles.active : ''}`} onClick={() => setRarityFilter((p) => toggleSet(p, key))}>{label}</button>
              ))}
            </div>
          </div>
          {hasActiveFilters && (
            <button className={styles.clearFilters} onClick={clearFilters}>Clear</button>
          )}
        </div>

        {/* Card display */}
        {cardList.length === 0 ? (
          <div className={styles.empty}>
            {Object.keys(cards).length === 0 ? (
              <><p>No cards in your collection yet.</p><Button variant="primary" onClick={() => navigate('/import')}>Import Cards</Button></>
            ) : (
              <><p>No cards match your filters.</p><Button variant="secondary" size="sm" onClick={clearFilters}>Clear filters</Button></>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          <div onMouseMove={handleMouseMove}>
            <CardGrid cards={cardDisplayList} onCardClick={setSelectedCard} renderCard={renderCardWithHover} columns={gridColumns} />
            {hovered && (
              <div className={styles.loupe} style={loupeStyle}>
                <img className={styles.loupeImg} src={getLargeUri(hovered)} alt={hovered.name} draggable={false} />
                <div className={styles.loupeName}>{hovered.name}</div>
              </div>
            )}
          </div>
        ) : (
          <div className={styles.listView} onMouseMove={handleMouseMove}>
            <div className={styles.listHeader}>
              <span className={styles.colName}>Name</span>
              <span className={styles.colType}>Type</span>
              <span className={styles.colMana}>Mana</span>
              <span className={styles.colSet}>Set</span>
              <span className={styles.colRarity}>Rar.</span>
              <span className={styles.colQty}>Qty</span>
              <span className={styles.colPrice}>Price</span>
            </div>
            {cardDisplayList.map((entry) => (
              <div
                key={entry.collectionId || entry.id}
                className={styles.listItem}
                draggable
                onDragStart={(e) => handleDragStart(e, entry)}
                onClick={() => setSelectedCard(entry)}
                onMouseEnter={() => handleMouseEnter(entry)}
                onMouseLeave={handleMouseLeave}
              >
                <span className={styles.colName}>{entry.name}</span>
                <span className={styles.colType}>{truncateType(entry.typeLine)}</span>
                <span className={styles.colMana}>{parseManaIcons(entry.manaCost)}</span>
                <span className={styles.colSet}>{(entry.set || '').toUpperCase()}</span>
                <span className={styles.colRarity}>{entry.rarity && <span className={styles.rarityDot} data-rarity={entry.rarity} />}</span>
                <div className={styles.colQty} onClick={(e) => e.stopPropagation()}>
                  <button onClick={() => handleQuantityChange(entry.collectionId || entry.id, (entry.collectionQuantity || entry.quantity) - 1)}>-</button>
                  <span>{entry.collectionQuantity || entry.quantity}</span>
                  <button onClick={() => handleQuantityChange(entry.collectionId || entry.id, (entry.collectionQuantity || entry.quantity) + 1)}>+</button>
                </div>
                <span className={styles.colPrice}>{entry.price ? `$${Number(entry.price).toFixed(2)}` : '—'}</span>
              </div>
            ))}
            {hovered && (
              <div className={styles.loupe} style={loupeStyle}>
                <img className={styles.loupeImg} src={getLargeUri(hovered)} alt={hovered.name} draggable={false} />
                <div className={styles.loupeName}>{hovered.name}</div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ═══ Filters panel (right) ═══ */}
      {filtersOpen && (
        <aside className={styles.sidebarRight}>
          <div className={styles.panelTitle}>Advanced Filters</div>
          <div className={styles.advancedPanel}>
            <div className={styles.advFilterGroup}>
              <h4>Keywords</h4>
              <div className={styles.filterPillsWrap}>
                {(showAllKeywords ? KEYWORD_ABILITIES_ALL : KEYWORD_ABILITIES_COMMON).map((kw) => (
                  <button key={kw} className={`${styles.pill} ${keywordFilter.has(kw) ? styles.active : ''}`} onClick={() => setKeywordFilter((p) => toggleSet(p, kw))}>{kw}</button>
                ))}
              </div>
              <button className={styles.showMoreBtn} onClick={() => setShowAllKeywords((v) => !v)}>
                {showAllKeywords ? 'Show fewer' : `Show all (${KEYWORD_ABILITIES_ALL.length})`}
              </button>
            </div>
            <div className={styles.advFilterGroup}>
              <h4>Strategy</h4>
              <div className={styles.filterPillsWrap}>
                {STRATEGY_THEMES.map(({ name, label }) => (
                  <button key={name} className={`${styles.pill} ${strategyFilter.has(name) ? styles.active : ''}`} onClick={() => setStrategyFilter((p) => toggleSet(p, name))}>{label}</button>
                ))}
              </div>
            </div>
            <div className={styles.advFilterGroup}>
              <h4>Subtype</h4>
              <input
                type="text"
                className={styles.subtypeSearch}
                value={subtypeSearch}
                onChange={(e) => setSubtypeSearch(e.target.value)}
                placeholder="Search types..."
              />
              <div className={styles.filterPillsWrap}>
                {filteredSubtypes.slice(0, 60).map(({ name, count }) => (
                  <button
                    key={name}
                    className={`${styles.pill} ${subtypeFilter.has(name) ? styles.active : ''}`}
                    onClick={() => setSubtypeFilter((p) => toggleSet(p, name))}
                    title={`${count} card${count !== 1 ? 's' : ''}`}
                  >
                    {name}
                  </button>
                ))}
                {filteredSubtypes.length > 60 && (
                  <span className={styles.moreCount}>+{filteredSubtypes.length - 60} more</span>
                )}
              </div>
            </div>
            {(keywordFilter.size > 0 || strategyFilter.size > 0 || subtypeFilter.size > 0) && (
              <button className={styles.clearFilters} onClick={() => { setKeywordFilter(new Set()); setStrategyFilter(new Set()); setSubtypeFilter(new Set()); setSubtypeSearch('') }}>Clear advanced</button>
            )}
          </div>
        </aside>
      )}

      <Modal isOpen={selectedCard !== null} onClose={() => setSelectedCard(null)} title={selectedCard?.name}>
        {selectedCard && <CardDetail card={selectedCard} />}
      </Modal>
    </div>
  )
}
