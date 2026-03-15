import { Link } from 'react-router';
import DeckMatchBadge from './DeckMatchBadge';
import styles from './DeckCard.module.css';

const COLOR_DOTS = {
  W: '#F9FAF4',
  U: '#0E68AB',
  B: '#150B00',
  R: '#D3202A',
  G: '#00733E',
};

function DeckCard({ deck, onClick }) {
  const {
    id,
    name,
    format,
    colors: colorIdentity = [],
    author,
    cardCount = 0,
    owned,
    total,
    source = 'moxfield',
  } = deck || {};

  const content = (
    <div className={styles.card} onClick={onClick} role={onClick ? 'button' : undefined}>
      <div className={styles.top}>
        {format && <span className={styles.formatBadge}>{format}</span>}
        {colorIdentity.length > 0 && (
          <span className={styles.colors}>
            {colorIdentity.map((c) => (
              <span
                key={c}
                className={styles.colorDot}
                style={{ backgroundColor: COLOR_DOTS[c] || '#CAC5C0' }}
                aria-label={c}
              />
            ))}
          </span>
        )}
      </div>

      <h3 className={styles.name}>{name || 'Untitled Deck'}</h3>

      <div className={styles.meta}>
        {author && <span className={styles.author}>{author}</span>}
        <span className={styles.count}>{cardCount} cards</span>
      </div>

      {owned != null && total != null && (
        <div className={styles.matchRow}>
          <DeckMatchBadge owned={owned} total={total} />
        </div>
      )}
    </div>
  );

  if (id && !onClick) {
    return (
      <Link to={`/decks/${source}/${id}`} className={styles.link}>
        {content}
      </Link>
    );
  }

  return content;
}

export default DeckCard;
