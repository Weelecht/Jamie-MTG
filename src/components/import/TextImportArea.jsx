import { useCallback } from 'react';
import styles from './TextImportArea.module.css';

const PLACEHOLDER = `4 Lightning Bolt
2 Counterspell
1 Swords to Plowshares
3 Birds of Paradise`;

function TextImportArea({ value = '', onChange, onSubmit }) {
  const handleChange = useCallback(
    (e) => {
      onChange?.(e.target.value);
    },
    [onChange]
  );

  const handleSubmit = useCallback(
    (e) => {
      e.preventDefault();
      if (value.trim()) {
        onSubmit?.(value);
      }
    },
    [value, onSubmit]
  );

  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        if (value.trim()) {
          onSubmit?.(value);
        }
      }
    },
    [value, onSubmit]
  );

  return (
    <form className={styles.container} onSubmit={handleSubmit}>
      <label htmlFor="card-import-text" className={styles.label}>
        Paste your card list
      </label>
      <textarea
        id="card-import-text"
        className={styles.textarea}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder={PLACEHOLDER}
        rows={10}
        spellCheck={false}
        autoComplete="off"
      />
      <div className={styles.footer}>
        <span className={styles.hint}>
          Format: quantity + card name, one per line. Press Ctrl+Enter to submit.
        </span>
        <button
          type="submit"
          className={styles.submitBtn}
          disabled={!value.trim()}
        >
          Import Cards
        </button>
      </div>
    </form>
  );
}

export default TextImportArea;
