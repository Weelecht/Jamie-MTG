import styles from './DeckMatchBadge.module.css';

function getColor(percentage) {
  if (percentage >= 0.85) return '#00c853';
  if (percentage >= 0.6) return '#a8c026';
  if (percentage >= 0.4) return '#f9a825';
  if (percentage >= 0.2) return '#ff8f00';
  return '#d3202a';
}

function DeckMatchBadge({ owned = 0, total = 0 }) {
  const percentage = total > 0 ? owned / total : 0;
  const color = getColor(percentage);

  return (
    <span
      className={styles.badge}
      style={{ borderColor: color, color }}
      title={`${Math.round(percentage * 100)}% owned`}
    >
      <span className={styles.count}>{owned}/{total}</span>
      <span className={styles.label}>owned</span>
    </span>
  );
}

export default DeckMatchBadge;
