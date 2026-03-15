import { useState, useCallback, useMemo } from 'react';
import { useCardSearch } from '../../hooks/useCardSearch';
import { useCollectionStore } from '../../stores/useCollectionStore';
import { MTG_FORMATS, FORMAT_LABELS } from '../../utils/constants';
import styles from './BuildAroundPicker.module.css';

const COLOR_DOTS = {
  W: '#F9FAF4',
  U: '#0E68AB',
  B: '#150B00',
  R: '#D3202A',
  G: '#00733E',
};

function BuildAroundPicker({ onSelect, selectedCard, selectedFormat, onFormatChange }) {
  const { results, loading, search } = useCardSearch();
  const cards = useCollectionStore((s) => s.cards);
  const [tab, setTab] = useState('search'); // 'search' | 'collection'
  const [query, setQuery] = useState('');
  const [collectionFilter, setCollectionFilter] = useState('');

  const collectionCards = useMemo(() => {
    let list = Object.values(cards);
    if (collectionFilter) {
      const q = collectionFilter.toLowerCase();
      list = list.filter((c) => c.name?.toLowerCase().includes(q));
    }
    return list.slice(0, 50);
  }, [cards, collectionFilter]);

  const handleSearch = useCallback((e) => {
    const val = e.target.value;
    setQuery(val);
    if (val.trim().length >= 2) {
      search(val);
    }
  }, [search]);

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (query.trim().length >= 2) {
        search(query);
      }
    }
  }, [query, search]);

  return (
    <div className={styles.container}>
      <h3 className={styles.heading}>Build Around a Card</h3>
      <p className={styles.desc}>
        Pick any card to build a deck around — from your collection or search for any card
      </p>

      {/* Format selector */}
      <div className={styles.formatRow}>
        <label className={styles.formatLabel}>Format:</label>
        <select
          value={selectedFormat}
          onChange={(e) => onFormatChange(e.target.value)}
          className={styles.formatSelect}
        >
          {MTG_FORMATS.map((f) => (
            <option key={f} value={f}>{FORMAT_LABELS[f]}</option>
          ))}
        </select>
      </div>

      {/* Tabs */}
      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${tab === 'search' ? styles.active : ''}`}
          onClick={() => setTab('search')}
          type="button"
        >
          Search Any Card
        </button>
        <button
          className={`${styles.tab} ${tab === 'collection' ? styles.active : ''}`}
          onClick={() => setTab('collection')}
          type="button"
        >
          From Collection ({Object.keys(cards).length})
        </button>
      </div>

      {/* Search tab */}
      {tab === 'search' && (
        <div className={styles.searchSection}>
          <input
            type="text"
            value={query}
            onChange={handleSearch}
            onKeyDown={handleKeyDown}
            placeholder="Search for a card by name..."
            className={styles.searchInput}
          />
          {loading && <p className={styles.searching}>Searching...</p>}

          <div className={styles.cardList}>
            {results.map((card) => (
              <button
                key={card.scryfallId}
                className={`${styles.cardRow} ${selectedCard?.scryfallId === card.scryfallId ? styles.selected : ''}`}
                onClick={() => onSelect(card)}
                type="button"
              >
                <span className={styles.cardName}>{card.name}</span>
                <span className={styles.cardType}>{card.typeLine ?? card.type_line}</span>
                <span className={styles.cardColors}>
                  {(card.colorIdentity ?? card.color_identity ?? []).map((c) => (
                    <span
                      key={c}
                      className={styles.colorDot}
                      style={{ backgroundColor: COLOR_DOTS[c] || '#CAC5C0' }}
                    />
                  ))}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Collection tab */}
      {tab === 'collection' && (
        <div className={styles.searchSection}>
          <input
            type="text"
            value={collectionFilter}
            onChange={(e) => setCollectionFilter(e.target.value)}
            placeholder="Filter your collection..."
            className={styles.searchInput}
          />

          {collectionCards.length === 0 && (
            <p className={styles.empty}>
              {Object.keys(cards).length === 0
                ? 'No cards in your collection. Import some first!'
                : 'No cards match your filter.'}
            </p>
          )}

          <div className={styles.cardList}>
            {collectionCards.map((card) => (
              <button
                key={card.id ?? card.scryfallId}
                className={`${styles.cardRow} ${selectedCard?.name === card.name ? styles.selected : ''}`}
                onClick={() => onSelect(card)}
                type="button"
              >
                <span className={styles.cardName}>{card.name}</span>
                <span className={styles.cardQty}>{card.quantity}x</span>
                <span className={styles.cardSet}>{card.set?.toUpperCase()}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Selected card preview */}
      {selectedCard && (
        <div className={styles.preview}>
          <div className={styles.previewInfo}>
            <span className={styles.previewName}>{selectedCard.name}</span>
            <span className={styles.previewType}>
              {selectedCard.typeLine ?? selectedCard.type_line}
            </span>
            <span className={styles.previewColors}>
              {(selectedCard.colorIdentity ?? selectedCard.color_identity ?? []).map((c) => (
                <span
                  key={c}
                  className={styles.colorDot}
                  style={{ backgroundColor: COLOR_DOTS[c] || '#CAC5C0' }}
                />
              ))}
            </span>
          </div>
          {selectedCard.oracleText || selectedCard.oracle_text ? (
            <p className={styles.previewOracle}>
              {selectedCard.oracleText ?? selectedCard.oracle_text}
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}

export default BuildAroundPicker;
