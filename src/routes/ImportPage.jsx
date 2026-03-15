import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router'
import TextImportArea from '../components/import/TextImportArea'
import CsvUploader from '../components/import/CsvUploader'
import ImportPreview from '../components/import/ImportPreview'
import Button from '../components/shared/Button'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import { useImport } from '../hooks/useImport'
import { useUIStore } from '../stores/useUIStore'
import styles from './ImportPage.module.css'

export default function ImportPage() {
  const navigate = useNavigate()
  const [mode, setMode] = useState('text')
  const [textValue, setTextValue] = useState('')
  const { step, parsedCards, resolvedCards, errors, progress, parseInput, resolveCards, confirmImport, reset } = useImport()
  const addToast = useUIStore((s) => s.addToast)

  const handleTextSubmit = useCallback(() => {
    if (textValue.trim()) {
      parseInput(textValue, 'text')
    }
  }, [textValue, parseInput])

  const handleCsvLoad = useCallback(
    (content) => {
      parseInput(content, 'csv')
    },
    [parseInput],
  )

  const handleResolve = useCallback(async (source) => {
    await resolveCards(source)
  }, [resolveCards])

  const handleConfirm = useCallback(async () => {
    await confirmImport(mode === 'csv' ? 'csv' : 'paste')
    addToast('Cards imported successfully!', 'success')
  }, [confirmImport, mode, addToast])

  const isFullWidth = step === 'resolved' && resolvedCards.length > 0

  return (
    <div className={`${styles.page} ${isFullWidth ? styles.pageWide : ''}`}>
      {!isFullWidth && (
        <>
          <h1>Import Cards</h1>
          <p className={styles.subtitle}>
            Add cards to your collection via text or CSV file
          </p>
        </>
      )}

      {step === 'input' && (
        <>
          <div className={styles.tabs}>
            <button
              className={`${styles.tab} ${mode === 'text' ? styles.active : ''}`}
              onClick={() => setMode('text')}
            >
              Paste Text
            </button>
            <button
              className={`${styles.tab} ${mode === 'csv' ? styles.active : ''}`}
              onClick={() => setMode('csv')}
            >
              Upload CSV
            </button>
          </div>

          {mode === 'text' ? (
            <TextImportArea
              value={textValue}
              onChange={setTextValue}
              onSubmit={handleTextSubmit}
            />
          ) : (
            <CsvUploader onFileLoaded={handleCsvLoad} />
          )}
        </>
      )}

      {step === 'parsing' && (
        <div className={styles.status}>
          <LoadingSpinner size="md" />
          <p>Parsing cards...</p>
        </div>
      )}

      {step === 'preview' && parsedCards.length > 0 && (
        <div className={styles.previewSection}>
          <h2>
            Parsed {parsedCards.length} card{parsedCards.length !== 1 ? 's' : ''}
          </h2>
          {errors.length > 0 && (
            <div className={styles.errors}>
              <p>{errors.length} line(s) could not be parsed:</p>
              <ul>
                {errors.slice(0, 5).map((e, i) => (
                  <li key={i}>
                    {typeof e === 'string' ? e : e.name ? `${e.name}: ${e.error}` : e.error}
                  </li>
                ))}
                {errors.length > 5 && (
                  <li>...and {errors.length - 5} more</li>
                )}
              </ul>
            </div>
          )}
          <Button variant="primary" onClick={() => handleResolve('scryfall')}>
            Look Up Cards on Scryfall
          </Button>
        </div>
      )}

      {step === 'resolving' && (
        <div className={styles.status}>
          <LoadingSpinner size="md" />
          <p>
            Looking up cards... {progress.current}/{progress.total}
          </p>
          <div className={styles.progressBar}>
            <div
              className={styles.progressFill}
              style={{
                width: `${(progress.current / Math.max(progress.total, 1)) * 100}%`,
              }}
            />
          </div>
        </div>
      )}

      {step === 'resolved' && (
        <>
          {errors.length > 0 && (
            <div className={styles.errors}>
              <p>{errors.length} card(s) not found:</p>
              <ul>
                {errors.slice(0, 5).map((e, i) => (
                  <li key={i}>
                    {typeof e === 'string' ? e : e.name ? `${e.name}: ${e.error}` : e.error}
                  </li>
                ))}
                {errors.length > 5 && (
                  <li>...and {errors.length - 5} more</li>
                )}
              </ul>
            </div>
          )}
          {resolvedCards.length > 0 ? (
            <ImportPreview
              cards={resolvedCards}
              onConfirm={handleConfirm}
              onCancel={() => { reset(); setTextValue(''); }}
            />
          ) : (
            <div className={styles.done}>
              <p>No cards could be resolved. Check spelling and try again.</p>
              <Button variant="secondary" onClick={() => { reset(); setTextValue(''); }}>
                Try Again
              </Button>
            </div>
          )}
        </>
      )}

      {step === 'importing' && (
        <div className={styles.status}>
          <LoadingSpinner size="md" />
          <p>Adding cards to collection...</p>
        </div>
      )}

      {step === 'done' && (
        <div className={styles.done}>
          <h2>Import Complete!</h2>
          <p>Your cards have been added to the collection.</p>
          <div className={styles.doneActions}>
            <Button
              variant="primary"
              onClick={() => navigate('/collection')}
            >
              View Collection
            </Button>
            <Button
              variant="secondary"
              onClick={() => { reset(); setTextValue(''); }}
            >
              Import More
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
