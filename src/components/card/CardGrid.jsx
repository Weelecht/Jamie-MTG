import CardImage from './CardImage';
import styles from './CardGrid.module.css';

function defaultRenderCard(card, onCardClick) {
  return (
    <div
      className={styles.cardWrapper}
      onClick={() => onCardClick?.(card)}
      role={onCardClick ? 'button' : undefined}
      tabIndex={onCardClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (onCardClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onCardClick(card);
        }
      }}
    >
      <CardImage card={card} size="normal" />
    </div>
  );
}

function CardGrid({ cards = [], onCardClick, renderCard, columns }) {
  if (!cards.length) {
    return (
      <div className={styles.empty}>
        <p className={styles.emptyText}>No cards to display</p>
      </div>
    );
  }

  const gridStyle = columns
    ? { gridTemplateColumns: `repeat(${columns}, 1fr)` }
    : undefined;

  return (
    <div className={styles.grid} style={gridStyle}>
      {cards.map((card, index) => (
        <div key={card.scryfallId || card.id || `${card.name}-${index}`} className={styles.item}>
          {renderCard
            ? renderCard(card, index)
            : defaultRenderCard(card, onCardClick)}
        </div>
      ))}
    </div>
  );
}

export default CardGrid;
