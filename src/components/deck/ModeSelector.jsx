import styles from './ModeSelector.module.css';
import { MODE_LABELS, MODE_DESCRIPTIONS } from '../../utils/constants';

const MODE_ICONS = {
  bestPossible: '\u2605',   // star
  collectionOnly: '\u25A6', // square grid
  budgetSmart: '\u00A4',    // currency sign
};

function ModeSelector({ selected, onChange }) {
  return (
    <div className={styles.container}>
      <h3 className={styles.heading}>Generation Mode</h3>
      <div className={styles.modes}>
        {Object.entries(MODE_LABELS).map(([mode, label]) => (
          <button
            key={mode}
            className={`${styles.modeBtn} ${selected === mode ? styles.active : ''}`}
            onClick={() => onChange(mode)}
            type="button"
          >
            <span className={styles.icon}>{MODE_ICONS[mode]}</span>
            <span className={styles.label}>{label}</span>
            <span className={styles.desc}>{MODE_DESCRIPTIONS[mode]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default ModeSelector;
