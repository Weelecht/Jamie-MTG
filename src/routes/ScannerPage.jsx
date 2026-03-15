import { useState, useRef, useCallback, useEffect } from 'react'
import Button from '../components/shared/Button'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import Modal from '../components/shared/Modal'
import CardDetail from '../components/card/CardDetail'
import { useCamera } from '../hooks/useCamera'
import { useCollectionStore } from '../stores/useCollectionStore'
import { useUIStore } from '../stores/useUIStore'
import { getCardByName } from '../services/api/scryfall'
import styles from './ScannerPage.module.css'

export default function ScannerPage() {
  const videoRef = useRef(null)
  const { stream, error: cameraError, isActive, startCamera, stopCamera, captureFrame } = useCamera()
  const addCards = useCollectionStore((s) => s.addCards)
  const addToast = useUIStore((s) => s.addToast)

  const [ocrAvailable, setOcrAvailable] = useState(null)
  const [processing, setProcessing] = useState(false)
  const [candidates, setCandidates] = useState([])
  const [selectedCandidate, setSelectedCandidate] = useState(null)
  const [scannedCards, setScannedCards] = useState([])
  const [previewCard, setPreviewCard] = useState(null)

  useEffect(() => {
    import('../services/scanner/ocrEngine.js')
      .then(() => setOcrAvailable(true))
      .catch(() => setOcrAvailable(false))
  }, [])

  useEffect(() => {
    if (stream && videoRef.current) {
      videoRef.current.srcObject = stream
    }
  }, [stream])

  const handleStartCamera = useCallback(async () => {
    await startCamera('environment')
  }, [startCamera])

  const handleCapture = useCallback(async () => {
    if (!videoRef.current) return
    setProcessing(true)
    setCandidates([])

    try {
      const imageData = captureFrame(videoRef.current)
      const { recognizeCardName } = await import('../services/scanner/ocrEngine.js')
      const ocrText = await recognizeCardName(imageData)

      if (ocrText) {
        const { matchOCRResult, createCardIndex } = await import(
          '../services/scanner/cardMatcher.js'
        )
        const results = await matchOCRResult(ocrText)
        setCandidates(results)
      } else {
        addToast('Could not read card name. Try adjusting angle/lighting.', 'error')
      }
    } catch (err) {
      addToast('Scan failed: ' + err.message, 'error')
    } finally {
      setProcessing(false)
    }
  }, [captureFrame, addToast])

  const handleConfirmCard = useCallback(
    async (cardName) => {
      try {
        const card = await getCardByName(cardName)
        if (card) {
          setScannedCards((prev) => [...prev, card])
          setCandidates([])
          addToast(`Added: ${card.name}`, 'success')
        }
      } catch {
        addToast('Card not found', 'error')
      }
    },
    [addToast],
  )

  const handleAddAllToCollection = useCallback(async () => {
    if (scannedCards.length === 0) return
    const entries = scannedCards.map((card) => ({
      scryfallId: card.scryfallId || card.id,
      oracleId: card.oracleId || card.oracle_id,
      name: card.name,
      quantity: 1,
      foil: false,
      set: card.set,
      collectorNumber: card.collector_number,
      source: 'scan',
      imageUris: card.imageUris ?? null,
    }))
    await addCards(entries)
    addToast(`${scannedCards.length} card(s) added to collection!`, 'success')
    setScannedCards([])
  }, [scannedCards, addCards, addToast])

  return (
    <div className={styles.page}>
      <h1>Card Scanner</h1>
      <p className={styles.subtitle}>
        Scan cards with your camera to add them to your collection
      </p>

      {ocrAvailable === false && (
        <div className={styles.warning}>
          OCR engine (tesseract.js) is not installed. Run{' '}
          <code>npm install tesseract.js</code> to enable scanning.
        </div>
      )}

      <div className={styles.scannerLayout}>
        <div className={styles.cameraSection}>
          {!isActive ? (
            <div className={styles.cameraPlaceholder}>
              <p>Camera not active</p>
              <Button variant="primary" onClick={handleStartCamera}>
                Start Camera
              </Button>
              {cameraError && (
                <p className={styles.error}>{cameraError}</p>
              )}
            </div>
          ) : (
            <div className={styles.viewfinder}>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={styles.video}
              />
              <div className={styles.guide}>
                <div className={styles.guideBox} />
              </div>
              <div className={styles.controls}>
                <Button
                  variant="primary"
                  onClick={handleCapture}
                  disabled={processing || !ocrAvailable}
                >
                  {processing ? 'Scanning...' : 'Capture'}
                </Button>
                <Button variant="secondary" onClick={stopCamera}>
                  Stop
                </Button>
              </div>
            </div>
          )}

          {processing && (
            <div className={styles.processing}>
              <LoadingSpinner size="sm" />
              <span>Processing image...</span>
            </div>
          )}

          {candidates.length > 0 && (
            <div className={styles.candidates}>
              <h3>Did you scan one of these?</h3>
              {candidates.map((c, i) => (
                <button
                  key={i}
                  className={styles.candidateBtn}
                  onClick={() => handleConfirmCard(c.name || c)}
                >
                  {c.name || c}
                  {c.score && (
                    <span className={styles.confidence}>
                      {(c.score * 100).toFixed(0)}%
                    </span>
                  )}
                </button>
              ))}
              <button
                className={styles.candidateBtn}
                onClick={() => setCandidates([])}
              >
                None of these
              </button>
            </div>
          )}
        </div>

        <div className={styles.resultsSection}>
          <h2>Scanned Cards ({scannedCards.length})</h2>
          {scannedCards.length > 0 && (
            <>
              <div className={styles.scannedList}>
                {scannedCards.map((card, i) => (
                  <div
                    key={i}
                    className={styles.scannedItem}
                    onClick={() => setPreviewCard(card)}
                  >
                    <span>{card.name}</span>
                    <span className={styles.setCode}>
                      {card.set?.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
              <Button variant="primary" onClick={handleAddAllToCollection}>
                Add All to Collection
              </Button>
            </>
          )}
          {scannedCards.length === 0 && (
            <p className={styles.noCards}>Scan cards to see them here</p>
          )}
        </div>
      </div>

      <Modal
        isOpen={previewCard !== null}
        onClose={() => setPreviewCard(null)}
        title={previewCard?.name}
      >
        {previewCard && <CardDetail card={previewCard} />}
      </Modal>
    </div>
  )
}
