import { useState, useCallback, useMemo, useEffect } from 'react'
import Button from '../components/shared/Button'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import ModeSelector from '../components/deck/ModeSelector'
import ArchetypeSelector from '../components/deck/ArchetypeSelector'
import BuildAroundPicker from '../components/deck/BuildAroundPicker'
import DeckResult from '../components/deck/DeckResult'
import { useDeckGenerator } from '../hooks/useDeckGenerator'
import { useCollectionStore } from '../stores/useCollectionStore'
import { classifyCollection } from '../services/matching/themeAnalyzer'
import styles from './DeckBuilderPage.module.css'

export default function DeckBuilderPage() {
  const {
    archetypes,
    archetypeFormats,
    result,
    loading,
    error,
    progressMessage,
    generate,
    generateAround,
    reset,
  } = useDeckGenerator()

  const cards = useCollectionStore((s) => s.cards)
  const loadCollection = useCollectionStore((s) => s.loadCollection)

  const [builderTab, setBuilderTab] = useState('archetype') // 'archetype' | 'buildAround'
  const [selectedArchetype, setSelectedArchetype] = useState('')
  const [selectedMode, setSelectedMode] = useState('bestPossible')
  const [budgetThreshold, setBudgetThreshold] = useState(5)

  // Build-around state
  const [buildAroundCard, setBuildAroundCard] = useState(null)
  const [buildAroundFormat, setBuildAroundFormat] = useState('commander')

  useEffect(() => {
    loadCollection()
  }, [loadCollection])

  const collectionCards = useMemo(() => Object.values(cards), [cards])

  const themeBreakdown = useMemo(() => {
    if (collectionCards.length === 0) return {}
    return classifyCollection(collectionCards)
  }, [collectionCards])

  const sortedThemes = useMemo(
    () =>
      Object.entries(themeBreakdown)
        .sort(([, a], [, b]) => b - a)
        .filter(([, count]) => count > 0)
        .map(([theme, count]) => ({ theme, count })),
    [themeBreakdown],
  )

  const handleGenerate = useCallback(async () => {
    if (builderTab === 'buildAround') {
      if (!buildAroundCard) return
      await generateAround(buildAroundCard, buildAroundFormat, selectedMode, { budgetThreshold })
    } else {
      if (!selectedArchetype) return
      await generate(selectedArchetype, selectedMode, { budgetThreshold })
    }
  }, [builderTab, selectedArchetype, buildAroundCard, buildAroundFormat, selectedMode, budgetThreshold, generate, generateAround])

  const handleReset = useCallback(() => {
    reset()
    setSelectedArchetype('')
    setBuildAroundCard(null)
  }, [reset])

  const canGenerate = builderTab === 'buildAround'
    ? !!buildAroundCard
    : !!selectedArchetype

  // If we have a result, show it prominently
  if (result) {
    return (
      <div className={styles.page}>
        <div className={styles.resultHeader}>
          <Button variant="secondary" size="sm" onClick={handleReset}>
            &larr; Build Another Deck
          </Button>
        </div>
        <DeckResult result={result} />
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <h1>Deck Builder</h1>
      <p className={styles.subtitle}>
        Generate decks based on proven strategies, real meta data, or build around any card
      </p>

      {/* Mode selector */}
      <ModeSelector selected={selectedMode} onChange={setSelectedMode} />

      {/* Budget threshold (only for budget mode) */}
      {selectedMode === 'budgetSmart' && (
        <div className={styles.budgetControl}>
          <label className={styles.budgetLabel}>
            Budget threshold: ${budgetThreshold}
            <input
              type="range"
              min={1}
              max={20}
              step={1}
              value={budgetThreshold}
              onChange={(e) => setBudgetThreshold(Number(e.target.value))}
              className={styles.budgetSlider}
            />
          </label>
          <span className={styles.budgetHint}>
            Cards above ${budgetThreshold} will be replaced with cheaper alternatives
          </span>
        </div>
      )}

      {/* Collection-only notice */}
      {selectedMode === 'collectionOnly' && collectionCards.length === 0 && (
        <div className={styles.notice}>
          Your collection is empty. Import cards first to use Collection Only mode,
          or switch to Best Possible mode.
        </div>
      )}

      {/* Builder approach tabs */}
      <div className={styles.approachTabs}>
        <button
          className={`${styles.approachTab} ${builderTab === 'archetype' ? styles.active : ''}`}
          onClick={() => setBuilderTab('archetype')}
          type="button"
        >
          Choose an Archetype
        </button>
        <button
          className={`${styles.approachTab} ${builderTab === 'buildAround' ? styles.active : ''}`}
          onClick={() => setBuilderTab('buildAround')}
          type="button"
        >
          Build Around a Card
        </button>
      </div>

      {/* Archetype selector */}
      {builderTab === 'archetype' && (
        <ArchetypeSelector
          archetypes={archetypes}
          formats={archetypeFormats}
          selected={selectedArchetype}
          onSelect={setSelectedArchetype}
        />
      )}

      {/* Build-around picker */}
      {builderTab === 'buildAround' && (
        <BuildAroundPicker
          selectedCard={buildAroundCard}
          onSelect={setBuildAroundCard}
          selectedFormat={buildAroundFormat}
          onFormatChange={setBuildAroundFormat}
        />
      )}

      {/* Generate button */}
      <div className={styles.generateSection}>
        <Button
          variant="primary"
          onClick={handleGenerate}
          disabled={!canGenerate || loading}
        >
          {loading ? 'Generating...' : builderTab === 'buildAround'
            ? `Build Deck Around ${buildAroundCard?.name ?? 'Card'}`
            : 'Generate Deck'}
        </Button>

        {error && (
          <p className={styles.error}>{error}</p>
        )}
      </div>

      {/* Loading state */}
      {loading && (
        <div className={styles.generatingState}>
          <LoadingSpinner size="lg" />
          <p>{progressMessage || 'Building your deck...'}</p>
        </div>
      )}

      {/* Collection theme breakdown */}
      {!loading && sortedThemes.length > 0 && (
        <section className={styles.breakdown}>
          <h2>Your Collection by Theme</h2>
          <div className={styles.breakdownGrid}>
            {sortedThemes.map(({ theme, count }) => (
              <div key={theme} className={styles.breakdownItem}>
                <span className={styles.breakdownTheme}>{theme}</span>
                <div className={styles.breakdownBar}>
                  <div
                    className={styles.breakdownFill}
                    style={{
                      width: `${(count / Math.max(sortedThemes[0]?.count || 1, 1)) * 100}%`,
                    }}
                  />
                </div>
                <span className={styles.breakdownCount}>{count}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
