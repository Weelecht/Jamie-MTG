import { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import CardDetail from '../card/CardDetail';
import Modal from '../shared/Modal';
import styles from './ImportPreview.module.css';

const CARD_ASPECT = 680 / 488;

function getImageUri(card) {
  const uris = card?.imageUris ?? card?.image_uris;
  const faces = card?.card_faces ?? card?.cardFaces;
  if (uris?.normal) return uris.normal;
  if (uris?.small) return uris.small;
  if (faces?.[0]) {
    const fu = faces[0].image_uris ?? faces[0].imageUris;
    return fu?.normal ?? fu?.small ?? null;
  }
  return null;
}

function getLargeUri(card) {
  const uris = card?.imageUris ?? card?.image_uris;
  const faces = card?.card_faces ?? card?.cardFaces;
  if (uris?.large) return uris.large;
  if (uris?.normal) return uris.normal;
  if (faces?.[0]) {
    const fu = faces[0].image_uris ?? faces[0].imageUris;
    return fu?.large ?? fu?.normal ?? null;
  }
  return null;
}

function computeColumns(count, w, h) {
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    const cardW = w / cols;
    const cardH = cardW * CARD_ASPECT;
    if (rows * cardH <= h) return cols;
  }
  return count;
}

function ImportPreview({ cards = [], onConfirm, onCancel }) {
  const [selectedCard, setSelectedCard] = useState(null);
  const [hovered, setHovered] = useState(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const gridRef = useRef(null);
  const [cols, setCols] = useState(5);

  const stats = useMemo(() => {
    const total = cards.length;
    const found = cards.filter(
      (c) => c.scryfallId || c.imageUris || c.image_uris,
    ).length;
    const notFound = total - found;
    const totalQty = cards.reduce((sum, c) => sum + (c.quantity || 1), 0);
    return { total, found, notFound, totalQty };
  }, [cards]);

  useEffect(() => {
    function recalc() {
      const el = gridRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setCols(computeColumns(cards.length, rect.width, rect.height));
    }
    recalc();
    window.addEventListener('resize', recalc);
    return () => window.removeEventListener('resize', recalc);
  }, [cards.length]);

  const handleMouseMove = useCallback((e) => {
    setMousePos({ x: e.clientX, y: e.clientY });
  }, []);

  const handleMouseEnter = useCallback((card) => {
    setHovered(card);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setHovered(null);
  }, []);

  // Position the loupe so it doesn't overflow the viewport
  const loupeStyle = useMemo(() => {
    if (!hovered) return { display: 'none' };
    const loupeW = 280;
    const loupeH = loupeW * CARD_ASPECT;
    let x = mousePos.x + 16;
    let y = mousePos.y - loupeH / 2;
    if (x + loupeW > window.innerWidth) x = mousePos.x - loupeW - 16;
    if (y < 4) y = 4;
    if (y + loupeH > window.innerHeight - 4) y = window.innerHeight - loupeH - 4;
    return {
      display: 'block',
      left: x,
      top: y,
      width: loupeW,
      height: loupeH,
    };
  }, [hovered, mousePos]);

  if (!cards.length) {
    return (
      <div className={styles.empty}>
        <p className={styles.emptyText}>No cards to preview</p>
      </div>
    );
  }

  const rows = Math.ceil(cards.length / cols);

  return (
    <div className={styles.container} onMouseMove={handleMouseMove}>
      <div className={styles.bar}>
        <div className={styles.stats}>
          <span className={styles.statValue}>{stats.totalQty}</span>
          <span className={styles.statLabel}>cards</span>
          <span className={styles.divider} />
          <span className={`${styles.statValue} ${styles.foundColor}`}>{stats.found}</span>
          <span className={styles.statLabel}>found</span>
          {stats.notFound > 0 && (
            <>
              <span className={styles.divider} />
              <span className={`${styles.statValue} ${styles.notFoundColor}`}>{stats.notFound}</span>
              <span className={styles.statLabel}>missing</span>
            </>
          )}
        </div>
        <div className={styles.actions}>
          <button type="button" className={styles.cancelBtn} onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={styles.confirmBtn}
            onClick={onConfirm}
            disabled={stats.found === 0}
          >
            Add {stats.found} to Collection
          </button>
        </div>
      </div>

      <div
        ref={gridRef}
        className={styles.grid}
        style={{
          '--cols': cols,
          '--rows': rows,
        }}
      >
        {cards.map((card, idx) => {
          const imgUrl = getImageUri(card);
          const row = Math.floor(idx / cols);
          const col = idx % cols;
          const diag = row + col;
          return (
            <div
              key={`${card.scryfallId || card.name}-${idx}`}
              className={styles.cell}
              style={{ '--d': diag }}
              onClick={() => setSelectedCard(card)}
              onMouseEnter={() => handleMouseEnter(card)}
              onMouseLeave={handleMouseLeave}
            >
              {imgUrl ? (
                <img
                  className={styles.cardImg}
                  src={imgUrl}
                  alt={card.name}
                  loading="eager"
                  draggable={false}
                />
              ) : (
                <div className={styles.noImage}>
                  <span className={styles.noImageName}>{card.name}</span>
                </div>
              )}
              {card.quantity > 1 && (
                <span className={styles.qtyBadge}>{card.quantity}x</span>
              )}
            </div>
          );
        })}
      </div>

      {hovered && (
        <div className={styles.loupe} style={loupeStyle}>
          <img
            className={styles.loupeImg}
            src={getLargeUri(hovered)}
            alt={hovered.name}
            draggable={false}
          />
          <div className={styles.loupeName}>{hovered.name}</div>
        </div>
      )}

      <Modal
        isOpen={selectedCard !== null}
        onClose={() => setSelectedCard(null)}
        title={selectedCard?.name}
      >
        {selectedCard && <CardDetail card={selectedCard} />}
      </Modal>
    </div>
  );
}

export default ImportPreview;
