import { useEffect, useState, useMemo, useCallback } from 'react'
import { useParams, Link, useNavigate } from 'react-router'
import DeckList from '../components/deck/DeckList'
import DeckMatchBadge from '../components/deck/DeckMatchBadge'
import CardDetail from '../components/card/CardDetail'
import Modal from '../components/shared/Modal'
import Button from '../components/shared/Button'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import { useDeckStore } from '../stores/useDeckStore'
import { useUIStore } from '../stores/useUIStore'
import { useDeckMatch } from '../hooks/useDeckMatch'
import { FORMAT_LABELS, COLOR_MAP } from '../utils/constants'
import styles from './DeckDetailPage.module.css'

export default function DeckDetailPage() {
  const { source, id } = useParams()
  const navigate = useNavigate()
  const currentDeck = useDeckStore((s) => s.currentDeck)
  const loading = useDeckStore((s) => s.loading)
  const fetchDeckDetail = useDeckStore((s) => s.fetchDeckDetail)
  const deleteDeck = useDeckStore((s) => s.deleteDeck)
  const addToast = useUIStore((s) => s.addToast)

  const [selectedCard, setSelectedCard] = useState(null)
  const [showMissing, setShowMissing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const handleDelete = useCallback(async () => {
    if (!currentDeck) return
    await deleteDeck(currentDeck.id)
    addToast('Deck deleted', 'success')
    navigate('/decks')
  }, [currentDeck, deleteDeck, addToast, navigate])

  const match = useDeckMatch(currentDeck)

  useEffect(() => {
    if (id && source) {
      fetchDeckDetail(id, source)
    }
  }, [id, source, fetchDeckDetail])

  const mainboardWithOwnership = useMemo(() => {
    if (!currentDeck?.mainboard || !match) return []
    return currentDeck.mainboard.map((card) => {
      const missing = match.missingCards.find(
        (m) => m.name === card.name || m.oracleId === card.oracleId,
      )
      return {
        ...card,
        owned: missing ? card.quantity - missing.quantityNeeded : card.quantity,
      }
    })
  }, [currentDeck, match])

  const sideboardWithOwnership = useMemo(() => {
    if (!currentDeck?.sideboard || !match) return []
    return currentDeck.sideboard.map((card) => {
      const missing = match.missingCards.find(
        (m) => m.name === card.name || m.oracleId === card.oracleId,
      )
      return {
        ...card,
        owned: missing ? card.quantity - missing.quantityNeeded : card.quantity,
      }
    })
  }, [currentDeck, match])

  if (loading || !currentDeck) {
    return (
      <div className={styles.loading}>
        <LoadingSpinner size="lg" />
        <p>Loading deck...</p>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <Link to="/decks" className={styles.backLink}>
          &larr; Back to Decks
        </Link>
        {!confirmDelete ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setConfirmDelete(true)}
          >
            Delete Deck
          </Button>
        ) : (
          <span className={styles.confirmRow}>
            <span className={styles.confirmText}>Delete this deck?</span>
            <Button variant="primary" size="sm" onClick={handleDelete}>
              Yes, Delete
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
          </span>
        )}
      </div>

      <header className={styles.header}>
        <div>
          <h1>{currentDeck.name}</h1>
          <div className={styles.meta}>
            {currentDeck.format && (
              <span className={styles.formatBadge}>
                {FORMAT_LABELS[currentDeck.format] || currentDeck.format}
              </span>
            )}
            {currentDeck.colors?.map((c) => (
              <span key={c} className={styles.colorDot} title={COLOR_MAP[c]}>
                {c}
              </span>
            ))}
            {currentDeck.author && (
              <span className={styles.author}>by {currentDeck.author}</span>
            )}
            <span className={styles.source}>
              {currentDeck.source}
            </span>
          </div>
        </div>
        {match && (
          <DeckMatchBadge owned={match.ownedCount} total={match.totalCount} />
        )}
      </header>

      {match && match.missingCards.length > 0 && (
        <div className={styles.matchSection}>
          <div className={styles.matchBar}>
            <div
              className={styles.matchFill}
              style={{ width: `${match.percentage}%` }}
            />
          </div>
          <div className={styles.matchDetails}>
            <span>
              {match.ownedCount}/{match.totalCount} cards owned (
              {match.percentage.toFixed(0)}%)
            </span>
            <span>Est. cost for missing: ${match.estimatedCost.toFixed(2)}</span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowMissing(!showMissing)}
          >
            {showMissing ? 'Hide' : 'Show'} Missing Cards
          </Button>

          {showMissing && (
            <div className={styles.missingList}>
              <h3>Missing Cards</h3>
              {match.missingCards.map((card, i) => (
                <div key={i} className={styles.missingCard}>
                  <span className={styles.missingQty}>
                    {card.quantityNeeded}x
                  </span>
                  <span className={styles.missingName}>{card.name}</span>
                  <span className={styles.missingPrice}>
                    ${(card.price || 0).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <section className={styles.cardSection}>
        <h2>
          Mainboard ({currentDeck.mainboard?.length || 0} cards)
        </h2>
        <DeckList cards={mainboardWithOwnership} onCardClick={setSelectedCard} />
      </section>

      {currentDeck.sideboard?.length > 0 && (
        <section className={styles.cardSection}>
          <h2>Sideboard ({currentDeck.sideboard.length})</h2>
          <DeckList
            cards={sideboardWithOwnership}
            onCardClick={setSelectedCard}
          />
        </section>
      )}

      {currentDeck.commander?.length > 0 && (
        <section className={styles.cardSection}>
          <h2>Commander</h2>
          <DeckList
            cards={currentDeck.commander.map((c) => ({ ...c, owned: c.quantity }))}
            onCardClick={setSelectedCard}
          />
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
