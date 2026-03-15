import { useState, useEffect, useCallback, useMemo } from 'react'
import DeckCard from '../components/deck/DeckCard'
import SearchInput from '../components/shared/SearchInput'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import Button from '../components/shared/Button'
import { useDeckStore } from '../stores/useDeckStore'
import { MTG_FORMATS, FORMAT_LABELS } from '../utils/constants'
import styles from './MetaDecksPage.module.css'

export default function MetaDecksPage() {
  const decks = useDeckStore((s) => s.decks)
  const loading = useDeckStore((s) => s.loading)
  const filters = useDeckStore((s) => s.filters)
  const setFilters = useDeckStore((s) => s.setFilters)
  const fetchPopularDecks = useDeckStore((s) => s.fetchPopularDecks)
  const getFilteredDecks = useDeckStore((s) => s.getFilteredDecks)
  const loadCachedDecks = useDeckStore((s) => s.loadCachedDecks)

  const [page, setPage] = useState(1)

  useEffect(() => {
    loadCachedDecks()
  }, [loadCachedDecks])

  const handleFormatChange = useCallback(
    (format) => {
      setFilters({ format })
      setPage(1)
    },
    [setFilters],
  )

  const handleSourceChange = useCallback(
    (source) => {
      setFilters({ source })
      setPage(1)
    },
    [setFilters],
  )

  const handleSearch = useCallback(
    (search) => {
      setFilters({ search })
    },
    [setFilters],
  )

  const handleFetch = useCallback(
    async (source) => {
      const format = filters.format === 'all' ? '' : filters.format
      await fetchPopularDecks(format, page, source || 'moxfield')
    },
    [fetchPopularDecks, filters.format, page],
  )

  const handleLoadMore = useCallback(() => {
    setPage((p) => p + 1)
    handleFetch(filters.source === 'all' ? 'moxfield' : filters.source)
  }, [handleFetch, filters.source])

  const filteredDecks = useMemo(() => getFilteredDecks(), [decks, filters])

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>Decks</h1>
        <div className={styles.fetchActions}>
          <Button
            variant="primary"
            size="sm"
            onClick={() => handleFetch('moxfield')}
            disabled={loading}
          >
            Fetch Moxfield
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleFetch('archidekt')}
            disabled={loading}
          >
            Fetch Archidekt
          </Button>
        </div>
      </header>

      <div className={styles.controls}>
        <SearchInput placeholder="Search decks..." onChange={handleSearch} />
      </div>

      <div className={styles.formatTabs}>
        <button
          className={`${styles.formatTab} ${filters.format === 'all' ? styles.active : ''}`}
          onClick={() => handleFormatChange('all')}
        >
          All
        </button>
        {MTG_FORMATS.map((f) => (
          <button
            key={f}
            className={`${styles.formatTab} ${filters.format === f ? styles.active : ''}`}
            onClick={() => handleFormatChange(f)}
          >
            {FORMAT_LABELS[f]}
          </button>
        ))}
      </div>

      <div className={styles.sourceTabs}>
        {['all', 'moxfield', 'archidekt', 'user'].map((s) => (
          <button
            key={s}
            className={`${styles.sourceTab} ${filters.source === s ? styles.active : ''}`}
            onClick={() => handleSourceChange(s)}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      {loading && decks.length === 0 && (
        <div className={styles.loadingState}>
          <LoadingSpinner size="lg" />
          <p>Fetching decks...</p>
        </div>
      )}

      {!loading && filteredDecks.length === 0 && (
        <div className={styles.emptyState}>
          <p>No decks found. Fetch decks from Moxfield or Archidekt to get started.</p>
        </div>
      )}

      <div className={styles.deckGrid}>
        {filteredDecks.map((deck) => (
          <DeckCard key={deck.id} deck={deck} />
        ))}
      </div>

      {filteredDecks.length > 0 && (
        <div className={styles.loadMore}>
          <Button
            variant="secondary"
            onClick={handleLoadMore}
            disabled={loading}
          >
            {loading ? 'Loading...' : 'Load More'}
          </Button>
        </div>
      )}
    </div>
  )
}
