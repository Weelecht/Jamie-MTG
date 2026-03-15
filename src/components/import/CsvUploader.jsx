import { useState, useCallback, useRef } from 'react';
import styles from './CsvUploader.module.css';

function CsvUploader({ onFileLoaded }) {
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState(null);
  const inputRef = useRef(null);
  const dragCounter = useRef(0);

  const handleFile = useCallback(
    (file) => {
      if (!file) return;

      if (!file.name.toLowerCase().endsWith('.csv')) {
        return;
      }

      setFileName(file.name);

      const reader = new FileReader();
      reader.onload = (e) => {
        onFileLoaded?.(e.target.result, file.name);
      };
      reader.readAsText(file);
    },
    [onFileLoaded]
  );

  const handleDragEnter = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current += 1;
    if (dragCounter.current === 1) {
      setDragging(true);
    }
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current -= 1;
    if (dragCounter.current === 0) {
      setDragging(false);
    }
  }, []);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      dragCounter.current = 0;
      setDragging(false);

      const file = e.dataTransfer?.files?.[0];
      handleFile(file);
    },
    [handleFile]
  );

  const handleInputChange = useCallback(
    (e) => {
      const file = e.target.files?.[0];
      handleFile(file);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    },
    [handleFile]
  );

  const handleClick = useCallback(() => {
    inputRef.current?.click();
  }, []);

  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleClick();
      }
    },
    [handleClick]
  );

  return (
    <div
      className={`${styles.dropZone} ${dragging ? styles.active : ''}`}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label="Upload CSV file"
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv"
        className={styles.hiddenInput}
        onChange={handleInputChange}
        tabIndex={-1}
      />

      <div className={styles.icon}>
        <svg
          width="48"
          height="48"
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="8"
            y="6"
            width="32"
            height="36"
            rx="4"
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
          />
          <path
            d="M24 18v12M18 24l6-6 6 6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {fileName ? (
        <p className={styles.fileName}>{fileName}</p>
      ) : (
        <>
          <p className={styles.text}>
            Drag and drop a <strong>.csv</strong> file here
          </p>
          <p className={styles.subtext}>or click to browse</p>
        </>
      )}
    </div>
  );
}

export default CsvUploader;
