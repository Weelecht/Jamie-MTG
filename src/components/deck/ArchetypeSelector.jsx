import { useMemo, useState } from 'react';
import { FORMAT_LABELS } from '../../utils/constants';
import styles from './ArchetypeSelector.module.css';

const COLOR_DOTS = {
  W: '#F9FAF4',
  U: '#0E68AB',
  B: '#150B00',
  R: '#D3202A',
  G: '#00733E',
};

function ArchetypeSelector({ archetypes, formats, selected, onSelect }) {
  const [formatFilter, setFormatFilter] = useState('all');

  const filtered = useMemo(() => {
    if (formatFilter === 'all') return archetypes;
    return archetypes.filter((a) => a.format === formatFilter);
  }, [archetypes, formatFilter]);

  // Group by format for display
  const grouped = useMemo(() => {
    const groups = {};
    for (const arch of filtered) {
      const fmt = arch.format;
      if (!groups[fmt]) groups[fmt] = [];
      groups[fmt].push(arch);
    }
    return groups;
  }, [filtered]);

  return (
    <div className={styles.container}>
      <h3 className={styles.heading}>Choose an Archetype</h3>

      <div className={styles.formatTabs}>
        <button
          className={`${styles.formatTab} ${formatFilter === 'all' ? styles.active : ''}`}
          onClick={() => setFormatFilter('all')}
          type="button"
        >
          All
        </button>
        {formats.map((f) => (
          <button
            key={f}
            className={`${styles.formatTab} ${formatFilter === f ? styles.active : ''}`}
            onClick={() => setFormatFilter(f)}
            type="button"
          >
            {FORMAT_LABELS[f] || f}
          </button>
        ))}
      </div>

      {Object.entries(grouped).map(([format, archs]) => (
        <div key={format} className={styles.formatGroup}>
          {formatFilter === 'all' && (
            <h4 className={styles.formatLabel}>
              {FORMAT_LABELS[format] || format}
            </h4>
          )}
          <div className={styles.grid}>
            {archs.map((arch) => (
              <button
                key={arch.id}
                className={`${styles.card} ${selected === arch.id ? styles.active : ''}`}
                onClick={() => onSelect(arch.id)}
                type="button"
              >
                <div className={styles.cardTop}>
                  <span className={styles.archName}>{arch.name}</span>
                  <span className={styles.colorDots}>
                    {arch.colors.map((c) => (
                      <span
                        key={c}
                        className={styles.dot}
                        style={{ backgroundColor: COLOR_DOTS[c] || '#CAC5C0' }}
                      />
                    ))}
                  </span>
                </div>
                <p className={styles.strategy}>{arch.strategy}</p>
                <div className={styles.cardMeta}>
                  <span className={styles.formatBadge}>
                    {FORMAT_LABELS[arch.format] || arch.format}
                  </span>
                  <span className={styles.deckSize}>{arch.deckSize} cards</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      ))}

      {filtered.length === 0 && (
        <p className={styles.empty}>No archetypes available for this format.</p>
      )}
    </div>
  );
}

export default ArchetypeSelector;
