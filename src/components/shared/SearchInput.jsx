import { useState, useEffect, useRef, useCallback } from 'react';
import styles from './SearchInput.module.css';

export default function SearchInput({
  value = '',
  onChange,
  placeholder = 'Search...',
  className,
}) {
  const [internal, setInternal] = useState(value);
  const timerRef = useRef(null);
  const inputRef = useRef(null);

  // Sync external value changes
  useEffect(() => {
    setInternal(value);
  }, [value]);

  const debouncedChange = useCallback(
    (val) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        onChange?.(val);
      }, 300);
    },
    [onChange]
  );

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleChange = (e) => {
    const val = e.target.value;
    setInternal(val);
    debouncedChange(val);
  };

  const handleClear = () => {
    setInternal('');
    onChange?.('');
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    inputRef.current?.focus();
  };

  const rootClass = [styles.wrapper, className || ''].filter(Boolean).join(' ');

  return (
    <div className={rootClass}>
      <span className={styles.icon} aria-hidden="true">
        {/* Magnifying glass using Unicode */}
        &#x2315;
      </span>
      <input
        ref={inputRef}
        className={styles.input}
        type="text"
        value={internal}
        onChange={handleChange}
        placeholder={placeholder}
        aria-label={placeholder}
      />
      {internal.length > 0 && (
        <button
          className={styles.clearButton}
          onClick={handleClear}
          type="button"
          aria-label="Clear search"
        >
          &times;
        </button>
      )}
    </div>
  );
}
