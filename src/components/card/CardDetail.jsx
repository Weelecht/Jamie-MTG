import { useState, useEffect, useCallback } from 'react';
import CardImage from './CardImage';
import ManaSymbol from './ManaSymbol';
import { getCardPrintings } from '../../services/api/scryfall';
import { useCollectionStore } from '../../stores/useCollectionStore';
import { useUIStore } from '../../stores/useUIStore';
import styles from './CardDetail.module.css';

const MANA_REGEX = /\{([^}]+)\}/g;

function parseManaSymbols(manaCost) {
  if (!manaCost) return null;

  const parts = [];
  let match;
  let lastIndex = 0;

  while ((match = MANA_REGEX.exec(manaCost)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <span key={`text-${lastIndex}`}>{manaCost.slice(lastIndex, match.index)}</span>
      );
    }
    parts.push(<ManaSymbol key={`mana-${match.index}`} symbol={match[1]} size="md" />);
    lastIndex = MANA_REGEX.lastIndex;
  }

  MANA_REGEX.lastIndex = 0;

  if (parts.length === 0) {
    return <span>{manaCost}</span>;
  }

  return parts;
}

function parseOracleText(text) {
  if (!text) return null;

  const segments = text.split(MANA_REGEX);
  MANA_REGEX.lastIndex = 0;

  const symbols = [];
  let match;
  while ((match = MANA_REGEX.exec(text)) !== null) {
    symbols.push(match[1]);
  }
  MANA_REGEX.lastIndex = 0;

  const result = [];
  let symbolIdx = 0;

  for (let i = 0; i < segments.length; i++) {
    if (i % 2 === 0) {
      const lines = segments[i].split('\n');
      lines.forEach((line, lineIdx) => {
        if (lineIdx > 0) {
          result.push(<br key={`br-${i}-${lineIdx}`} />);
        }
        if (line) {
          result.push(<span key={`seg-${i}-${lineIdx}`}>{line}</span>);
        }
      });
    } else {
      result.push(
        <ManaSymbol key={`sym-${i}-${symbolIdx}`} symbol={segments[i]} size="sm" />
      );
      symbolIdx++;
    }
  }

  return result;
}

const RARITY_COLORS = {
  common: '#6b7280',
  uncommon: '#717D8A',
  rare: '#C7A44E',
  mythic: '#D35400',
  special: '#905D9E',
  bonus: '#905D9E',
};

const LEGALITY_LABELS = {
  legal: 'Legal',
  not_legal: 'Not Legal',
  banned: 'Banned',
  restricted: 'Restricted',
};

const LEGALITY_FORMATS = [
  'standard',
  'pioneer',
  'modern',
  'legacy',
  'vintage',
  'commander',
  'pauper',
];

function CardDetail({ card }) {
  const [activeCard, setActiveCard] = useState(card);
  const [printings, setPrintings] = useState([]);
  const [loadingPrintings, setLoadingPrintings] = useState(false);
  const [addQty, setAddQty] = useState(1);
  const addCards = useCollectionStore((s) => s.addCards);
  const addToast = useUIStore((s) => s.addToast);

  // Reset when card prop changes
  useEffect(() => {
    setActiveCard(card);
    setPrintings([]);
    setAddQty(1);
  }, [card]);

  // Fetch printings on mount
  useEffect(() => {
    if (!card?.name) return;
    let cancelled = false;
    setLoadingPrintings(true);

    getCardPrintings(card.name).then((results) => {
      if (!cancelled) {
        setPrintings(results);
        setLoadingPrintings(false);
      }
    });

    return () => { cancelled = true; };
  }, [card?.name]);

  const handleSelectPrinting = useCallback((printing) => {
    setActiveCard(printing);
  }, []);

  const handleAddToCollection = useCallback(async () => {
    if (!activeCard) return;
    await addCards([{
      scryfallId: activeCard.scryfallId ?? activeCard.id,
      oracleId: activeCard.oracleId ?? activeCard.oracle_id ?? null,
      name: activeCard.name,
      quantity: addQty,
      foil: false,
      set: activeCard.set ?? '',
      collectorNumber: activeCard.collectorNumber ?? activeCard.collector_number ?? '',
      source: 'manual',
      colors: activeCard.colors ?? [],
      colorIdentity: activeCard.colorIdentity ?? activeCard.color_identity ?? [],
      price: parseFloat(activeCard.prices?.usd ?? 0) || 0,
      imageUris: activeCard.imageUris ?? activeCard.image_uris ?? null,
    }]);
    addToast(`Added ${addQty}x ${activeCard.name} to collection`, 'success');
  }, [activeCard, addQty, addCards, addToast]);

  if (!activeCard) return null;

  const manaCost = activeCard.manaCost ?? activeCard.mana_cost ?? activeCard.card_faces?.[0]?.mana_cost;
  const oracleText = activeCard.oracleText ?? activeCard.oracle_text ?? activeCard.card_faces?.[0]?.oracle_text;
  const typeLine = activeCard.typeLine ?? activeCard.type_line ?? activeCard.card_faces?.[0]?.type_line;
  const setName = activeCard.setName ?? activeCard.set_name ?? (activeCard.set || '').toUpperCase();
  const collectorNumber = activeCard.collectorNumber ?? activeCard.collector_number;
  const flavorText = activeCard.flavorText ?? activeCard.flavor_text;
  const rarityColor = RARITY_COLORS[activeCard.rarity] || RARITY_COLORS.common;

  return (
    <div className={styles.container}>
      <div className={styles.imageColumn}>
        <CardImage card={activeCard} size="large" />
        <div className={styles.addToCollection}>
          <div className={styles.qtyRow}>
            <button
              className={styles.qtyBtn}
              onClick={() => setAddQty((q) => Math.max(1, q - 1))}
              disabled={addQty <= 1}
              type="button"
            >
              -
            </button>
            <span className={styles.qtyValue}>{addQty}</span>
            <button
              className={styles.qtyBtn}
              onClick={() => setAddQty((q) => q + 1)}
              type="button"
            >
              +
            </button>
          </div>
          <button
            className={styles.addBtn}
            onClick={handleAddToCollection}
            type="button"
          >
            Add to Collection
          </button>
        </div>
      </div>

      <div className={styles.infoColumn}>
        <div className={styles.header}>
          <h2 className={styles.name}>{activeCard.name}</h2>
          {manaCost && (
            <span className={styles.manaCost}>{parseManaSymbols(manaCost)}</span>
          )}
        </div>

        {typeLine && <p className={styles.typeLine}>{typeLine}</p>}

        {oracleText && (
          <div className={styles.oracleText}>{parseOracleText(oracleText)}</div>
        )}

        {(activeCard.power != null || activeCard.toughness != null) && (
          <p className={styles.pt}>
            {activeCard.power}/{activeCard.toughness}
          </p>
        )}

        {flavorText && (
          <p className={styles.flavorText}>{flavorText}</p>
        )}

        <div className={styles.meta}>
          {setName && (
            <span className={styles.metaItem}>
              <span className={styles.metaLabel}>Set</span>
              <span>{setName}</span>
            </span>
          )}
          {activeCard.rarity && (
            <span className={styles.metaItem}>
              <span className={styles.metaLabel}>Rarity</span>
              <span
                className={styles.rarityBadge}
                style={{ backgroundColor: rarityColor }}
              >
                {activeCard.rarity.charAt(0).toUpperCase() + activeCard.rarity.slice(1)}
              </span>
            </span>
          )}
          {collectorNumber && (
            <span className={styles.metaItem}>
              <span className={styles.metaLabel}>Number</span>
              <span>#{collectorNumber}</span>
            </span>
          )}
        </div>

        {activeCard.prices && (
          <div className={styles.prices}>
            <h3 className={styles.sectionTitle}>Prices</h3>
            <div className={styles.priceGrid}>
              {activeCard.prices.usd && (
                <span className={styles.priceItem}>
                  <span className={styles.priceLabel}>Normal</span>
                  <span className={styles.priceValue}>${activeCard.prices.usd}</span>
                </span>
              )}
              {activeCard.prices.usd_foil && (
                <span className={styles.priceItem}>
                  <span className={styles.priceLabel}>Foil</span>
                  <span className={styles.priceValue}>${activeCard.prices.usd_foil}</span>
                </span>
              )}
              {!activeCard.prices.usd && !activeCard.prices.usd_foil && (
                <span className={styles.priceNone}>No pricing data</span>
              )}
            </div>
          </div>
        )}

        {activeCard.legalities && (
          <div className={styles.legalities}>
            <h3 className={styles.sectionTitle}>Legalities</h3>
            <div className={styles.legalityGrid}>
              {LEGALITY_FORMATS.map((format) => {
                const status = activeCard.legalities[format];
                if (!status) return null;
                return (
                  <span
                    key={format}
                    className={`${styles.legalityItem} ${styles[`legality_${status}`] || ''}`}
                  >
                    <span className={styles.legalityStatus}>
                      {LEGALITY_LABELS[status] || status}
                    </span>
                    <span className={styles.legalityFormat}>
                      {format.charAt(0).toUpperCase() + format.slice(1)}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Printings / Editions ── */}
        <div className={styles.printings}>
          <h3 className={styles.sectionTitle}>
            Editions{printings.length > 0 ? ` (${printings.length})` : ''}
          </h3>
          {loadingPrintings && (
            <span className={styles.printingsLoading}>Loading editions...</span>
          )}
          {printings.length > 0 && (
            <div className={styles.printingsGrid}>
              {printings.map((p) => {
                const isActive = p.scryfallId === activeCard.scryfallId;
                const imgUrl =
                  p.imageUris?.small ||
                  p.imageUris?.normal ||
                  p.image_uris?.small ||
                  p.image_uris?.normal;
                return (
                  <button
                    key={p.scryfallId}
                    className={`${styles.printingThumb} ${isActive ? styles.printingActive : ''}`}
                    onClick={() => handleSelectPrinting(p)}
                    title={`${p.set?.toUpperCase()} - ${p.rarity}`}
                  >
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={`${p.name} (${p.set?.toUpperCase()})`}
                        className={styles.printingImg}
                        loading="lazy"
                        draggable={false}
                      />
                    ) : (
                      <span className={styles.printingCode}>
                        {p.set?.toUpperCase()}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default CardDetail;
