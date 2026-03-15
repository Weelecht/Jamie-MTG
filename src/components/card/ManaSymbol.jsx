import styles from './ManaSymbol.module.css';

const COLOR_MAP = {
  W: { bg: '#F9FAF4', text: '#33302D' },
  U: { bg: '#0E68AB', text: '#FFFFFF' },
  B: { bg: '#150B00', text: '#FFFFFF' },
  R: { bg: '#D3202A', text: '#FFFFFF' },
  G: { bg: '#00733E', text: '#FFFFFF' },
  C: { bg: '#CAC5C0', text: '#33302D' },
};

const SIZE_MAP = {
  sm: 18,
  md: 24,
  lg: 32,
};

function ManaSymbol({ symbol, size = 'md' }) {
  const key = symbol?.toUpperCase() ?? '';
  const color = COLOR_MAP[key] || COLOR_MAP.C;
  const px = SIZE_MAP[size] || SIZE_MAP.md;

  return (
    <span
      className={styles.symbol}
      style={{
        width: px,
        height: px,
        fontSize: px * 0.5,
        backgroundColor: color.bg,
        color: color.text,
      }}
      aria-label={`Mana: ${key}`}
    >
      {key}
    </span>
  );
}

export default ManaSymbol;
