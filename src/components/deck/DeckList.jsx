import { useMemo } from 'react';
import styles from './DeckList.module.css';

const TYPE_ORDER = [
  'Creature',
  'Planeswalker',
  'Instant',
  'Sorcery',
  'Artifact',
  'Enchantment',
  'Land',
  'Other',
];

function categorizeType(name) {
  if (!name) return 'Other';
  const lower = name.toLowerCase();
  for (const type of TYPE_ORDER) {
    if (type === 'Other') continue;
    if (lower.includes(type.toLowerCase())) return type;
  }
  return 'Other';
}

function DeckList({ cards = [], onCardClick }) {
  const grouped = useMemo(() => {
    const groups = {};

    for (const card of cards) {
      const category = categorizeType(card.typeLine || card.type);
      if (!groups[category]) {
        groups[category] = [];
      }
      groups[category].push(card);
    }

    return TYPE_ORDER
      .filter((type) => groups[type]?.length > 0)
      .map((type) => ({
        type,
        cards: groups[type],
        totalQty: groups[type].reduce((sum, c) => sum + (c.quantity || 1), 0),
      }));
  }, [cards]);

  if (!cards.length) {
    return (
      <div className={styles.empty}>
        <p className={styles.emptyText}>No cards in this deck</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {grouped.map((group) => (
        <div key={group.type} className={styles.group}>
          <h3 className={styles.groupHeader}>
            <span className={styles.groupName}>{group.type}</span>
            <span className={styles.groupCount}>({group.totalQty})</span>
          </h3>
          <ul className={styles.list}>
            {group.cards.map((card, idx) => (
              <li
                key={card.scryfallId || `${card.name}-${idx}`}
                className={styles.row}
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
                <span className={styles.quantity}>{card.quantity || 1}x</span>
                <span className={styles.cardName}>{card.name}</span>
                <span className={styles.ownership}>
                  {card.owned ? (
                    <span className={styles.ownedYes} aria-label="Owned">
                      &#10003;
                    </span>
                  ) : (
                    <span className={styles.ownedNo} aria-label="Not owned">
                      &#10007;
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export default DeckList;
