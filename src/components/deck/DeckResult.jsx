import { useMemo, useState, useCallback } from 'react';
import CardDetail from '../card/CardDetail';
import Modal from '../shared/Modal';
import Button from '../shared/Button';
import { ROLE_LABELS } from '../../utils/constants';
import { useDeckStore } from '../../stores/useDeckStore';
import { useUIStore } from '../../stores/useUIStore';
import styles from './DeckResult.module.css';

const ROLE_ORDER = ['build-around', 'payoff', 'enabler', 'removal', 'sweeper', 'draw', 'ramp', 'finisher', 'protection', 'flex', 'land'];

function DeckResult({ result }) {
  const [selectedCard, setSelectedCard] = useState(null);
  const [deckName, setDeckName] = useState(result?.deck?.name ?? '');
  const [showSubstitutions, setShowSubstitutions] = useState(false);
  const saveUserDeck = useDeckStore((s) => s.saveUserDeck);
  const addToast = useUIStore((s) => s.addToast);

  const { deck, meta, validation = [] } = result;
  const ruleErrors = validation.filter((v) => v.severity === 'error');
  const ruleWarnings = validation.filter((v) => v.severity === 'warning');

  const grouped = useMemo(() => {
    const groups = {};
    for (const card of deck.mainboard) {
      const role = card.role || 'flex';
      if (!groups[role]) groups[role] = [];
      groups[role].push(card);
    }

    return ROLE_ORDER
      .filter((r) => groups[r]?.length > 0)
      .map((role) => ({
        role,
        label: role === 'build-around' ? 'Build Around' : ROLE_LABELS[role] || (role === 'land' ? 'Lands' : role),
        cards: groups[role],
        totalQty: groups[role].reduce((s, c) => s + (c.quantity ?? 1), 0),
      }));
  }, [deck.mainboard]);

  const handleSave = useCallback(async () => {
    await saveUserDeck({
      ...deck,
      name: deckName || deck.name,
      source: 'user',
    });
    addToast('Deck saved!', 'success');
  }, [deck, deckName, saveUserDeck, addToast]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <input
          type="text"
          value={deckName}
          onChange={(e) => setDeckName(e.target.value)}
          className={styles.nameInput}
          placeholder="Deck name..."
        />
        <Button variant="primary" size="sm" onClick={handleSave}>
          Save Deck
        </Button>
      </div>

      {/* Stats bar */}
      <div className={styles.statsBar}>
        <div className={styles.stat}>
          <span className={styles.statValue}>{meta.totalCards}</span>
          <span className={styles.statLabel}>cards</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statValue}>{deck.nonLandCount}</span>
          <span className={styles.statLabel}>spells</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statValue}>{deck.landCount}</span>
          <span className={styles.statLabel}>lands</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statValue}>${meta.totalCost.toFixed(2)}</span>
          <span className={styles.statLabel}>est. cost</span>
        </div>
        {meta.ownedCount > 0 && (
          <div className={styles.stat}>
            <span className={`${styles.statValue} ${styles.ownedColor}`}>
              {meta.ownedCount}
            </span>
            <span className={styles.statLabel}>owned</span>
          </div>
        )}
      </div>

      {/* Rules validation results */}
      {ruleErrors.length > 0 && (
        <div className={styles.validationErrors}>
          <p className={styles.validationTitle}>Rules violations found:</p>
          {ruleErrors.map((v, i) => (
            <p key={i} className={styles.validationItem}>
              Rule {v.rule}: {v.message}
            </p>
          ))}
        </div>
      )}
      {ruleWarnings.length > 0 && (
        <div className={styles.validationWarnings}>
          {ruleWarnings.map((v, i) => (
            <p key={i} className={styles.validationItem}>
              Rule {v.rule}: {v.message}
            </p>
          ))}
        </div>
      )}
      {validation.length === 0 && (
        <div className={styles.validationPass}>
          Deck is rules-legal for {deck.format}
          {deck.startingLife ? ` (starting life: ${deck.startingLife})` : ''}
        </div>
      )}

      {/* Strategy description */}
      {deck.strategy && (
        <p className={styles.strategy}>{deck.strategy}</p>
      )}

      {/* Substitutions (budget mode) */}
      {meta.substitutions?.length > 0 && (
        <div className={styles.substitutionSection}>
          <button
            className={styles.subToggle}
            onClick={() => setShowSubstitutions(!showSubstitutions)}
            type="button"
          >
            {meta.substitutions.length} budget substitution{meta.substitutions.length !== 1 ? 's' : ''} made
            {' '}(saved ${meta.substitutions.reduce((s, sub) => s + sub.savings, 0).toFixed(2)})
            <span className={styles.chevron}>{showSubstitutions ? '\u25B2' : '\u25BC'}</span>
          </button>

          {showSubstitutions && (
            <div className={styles.subList}>
              {meta.substitutions.map((sub, i) => (
                <div key={i} className={styles.subRow}>
                  <span className={styles.subOriginal}>
                    {sub.original.name}
                    <span className={styles.subPrice}>${sub.original.price.toFixed(2)}</span>
                  </span>
                  <span className={styles.subArrow}>&rarr;</span>
                  <span className={styles.subReplacement}>
                    {sub.replacement.name}
                    <span className={styles.subPrice}>${sub.replacement.price.toFixed(2)}</span>
                    {sub.replacement.owned && <span className={styles.ownedBadge}>owned</span>}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Unfillable slots (collection mode) */}
      {meta.unfillableSlots?.length > 0 && (
        <div className={styles.unfillableSection}>
          <p className={styles.unfillableNote}>
            Some slots couldn't be fully filled from your collection:
          </p>
          <div className={styles.unfillableList}>
            {meta.unfillableSlots.map((slot, i) => (
              <span key={i} className={styles.unfillableItem}>
                {ROLE_LABELS[slot.role] || slot.role}: {slot.filled}/{slot.needed}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Card list grouped by role */}
      <div className={styles.cardList}>
        {grouped.map((group) => (
          <div key={group.role} className={styles.group}>
            <h3 className={styles.groupHeader}>
              <span className={styles.groupName}>{group.label}</span>
              <span className={styles.groupCount}>({group.totalQty})</span>
            </h3>
            <ul className={styles.list}>
              {group.cards.map((card, idx) => (
                <li
                  key={`${card.name}-${idx}`}
                  className={`${styles.row} ${card.isSubstitute ? styles.substitute : ''}`}
                  onClick={() => setSelectedCard(card)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedCard(card);
                    }
                  }}
                >
                  <span className={styles.qty}>{card.quantity ?? 1}x</span>
                  <span className={styles.cardName}>
                    {card.name}
                    {card.isSubstitute && <span className={styles.subBadge}>sub</span>}
                  </span>
                  <span className={styles.cardPrice}>
                    {card.price > 0 ? `$${card.price.toFixed(2)}` : ''}
                  </span>
                  {card.owned && (
                    <span className={styles.ownedMark} title="You own this">
                      &#10003;
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <Modal
        isOpen={selectedCard !== null}
        onClose={() => setSelectedCard(null)}
        title={selectedCard?.name}
      >
        {selectedCard && <CardDetail card={selectedCard} />}
      </Modal>
    </div>
  );
}

export default DeckResult;
