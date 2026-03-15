import { useState, useCallback, useEffect, useMemo } from 'react'
import { Link } from 'react-router'
import SearchInput from '../components/shared/SearchInput'
import CardGrid from '../components/card/CardGrid'
import CardDetail from '../components/card/CardDetail'
import CardImage from '../components/card/CardImage'
import Modal from '../components/shared/Modal'
import { useCollectionStore } from '../stores/useCollectionStore'
import { useCardSearch } from '../hooks/useCardSearch'
import styles from './Dashboard.module.css'

const CARD_ASPECT = 680 / 488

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

export default function Dashboard() {
  const { results, loading, search } = useCardSearch()
  const [selectedCard, setSelectedCard] = useState(null)
  const stats = useCollectionStore((s) => s.stats)
  const loadCollection = useCollectionStore((s) => s.loadCollection)

  const [gridColumns, setGridColumns] = useState(5)
  const [hovered, setHovered] = useState(null)
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 })

  useEffect(() => {
    loadCollection()
  }, [loadCollection])

  const handleSearch = useCallback(
    (query) => {
      if (query.trim().length >= 2) {
        search(query)
      }
    },
    [search],
  )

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

  const renderCardWithHover = useCallback(
    (card) => (
      <div
        className={styles.cardWrapper}
        data-rarity={card.rarity || undefined}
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
      </div>
    ),
    [handleMouseEnter, handleMouseLeave, loupeEnabled],
  )

  // Slider: moving right = bigger cards = fewer columns
  const sliderValue = 12 - gridColumns
  const handleSliderChange = useCallback((e) => {
    const cols = 12 - Number(e.target.value)
    setGridColumns(cols)
    if (cols < 6) setHovered(null)
  }, [])

  return (
    <div className={styles.dashboard}>
      <header className={styles.hero}>
        <h1>Jamie MTG</h1>
        <p className={styles.subtitle}>Deck Builder & Collection Manager</p>
      </header>

      <section className={styles.search}>
        <SearchInput
          placeholder="Search any Magic card..."
          onChange={handleSearch}
        />
      </section>

      {results.length > 0 && (
        <section className={styles.results}>
          <div className={styles.resultsHeader}>
            <h2>Search Results</h2>
            <div className={styles.sizeSlider}>
              <span className={styles.sizeIconSm}>&#9642;</span>
              <input
                type="range"
                min={2}
                max={10}
                value={sliderValue}
                onChange={handleSliderChange}
                aria-label="Card size"
              />
              <span className={styles.sizeIconLg}>&#9632;</span>
            </div>
          </div>
          <div onMouseMove={handleMouseMove}>
            <CardGrid
              cards={results}
              onCardClick={setSelectedCard}
              renderCard={renderCardWithHover}
              columns={gridColumns}
            />
            {hovered && (
              <div className={styles.loupe} style={loupeStyle}>
                <img className={styles.loupeImg} src={getLargeUri(hovered)} alt={hovered.name} draggable={false} />
                <div className={styles.loupeName}>{hovered.name}</div>
              </div>
            )}
          </div>
        </section>
      )}

      {loading && results.length === 0 && (
        <p className={styles.loadingText}>Searching...</p>
      )}

      {!loading && results.length === 0 && (
        <section className={styles.quickActions}>
          <h2>Quick Actions</h2>
          <div className={styles.actions}>
            <Link to="/import" className={styles.actionCard}>
              <span className={styles.actionIcon}>+</span>
              <span className={styles.actionLabel}>Import Cards</span>
              <span className={styles.actionDesc}>Add cards via text or CSV</span>
            </Link>
            <Link to="/collection" className={styles.actionCard}>
              <span className={styles.actionIcon}>&#9638;</span>
              <span className={styles.actionLabel}>My Collection</span>
              <span className={styles.actionDesc}>
                {stats.totalUnique > 0
                  ? `${stats.totalUnique} unique cards`
                  : 'View your cards'}
              </span>
            </Link>
            <Link to="/decks" className={styles.actionCard}>
              <span className={styles.actionIcon}>&#9733;</span>
              <span className={styles.actionLabel}>Decks</span>
              <span className={styles.actionDesc}>Browse popular decks</span>
            </Link>
            <Link to="/builder" className={styles.actionCard}>
              <span className={styles.actionIcon}>&#9881;</span>
              <span className={styles.actionLabel}>Deck Builder</span>
              <span className={styles.actionDesc}>Auto-generate decks</span>
            </Link>
          </div>

          {stats.totalUnique > 0 && (
            <div className={styles.statsBar}>
              <div className={styles.stat}>
                <span className={styles.statValue}>{stats.totalCards}</span>
                <span className={styles.statLabel}>Total Cards</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statValue}>{stats.totalUnique}</span>
                <span className={styles.statLabel}>Unique</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statValue}>
                  ${stats.estimatedValue.toFixed(2)}
                </span>
                <span className={styles.statLabel}>Est. Value</span>
              </div>
            </div>
          )}
        </section>
      )}

      <Modal
        isOpen={selectedCard !== null}
        onClose={() => setSelectedCard(null)}
        title={selectedCard?.name}
      >
        {selectedCard && <CardDetail card={selectedCard} />}
      </Modal>
    </div>
  )
}
