/**
 * React hook wrapping the deck generator engine.
 *
 * Manages loading/error/progress state and provides a clean API
 * for the DeckBuilderPage to call.
 */

import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { generateDeck, generateAroundCard } from '../services/deckGenerator/deckGenerator.js';
import { getAllArchetypes, getArchetypesByFormat, getArchetypeFormats } from '../services/deckGenerator/archetypes.js';
import useCollectionStore from '../stores/useCollectionStore.js';

export function useDeckGenerator() {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [progressMessage, setProgressMessage] = useState('');

  const cards = useCollectionStore((s) => s.cards);
  const loadCollection = useCollectionStore((s) => s.loadCollection);

  useEffect(() => {
    loadCollection();
  }, [loadCollection]);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const collection = useMemo(() => Object.values(cards), [cards]);
  const archetypes = useMemo(() => getAllArchetypes(), []);
  const archetypeFormats = useMemo(() => getArchetypeFormats(), []);

  const filterArchetypes = useCallback((format) => {
    return getArchetypesByFormat(format);
  }, []);

  const progressCallback = useCallback((msg) => {
    if (mountedRef.current) {
      setProgressMessage(msg);
    }
  }, []);

  /**
   * Generate a deck from a pre-defined archetype.
   */
  const generate = useCallback(async (archetypeId, mode, options = {}) => {
    setLoading(true);
    setError(null);
    setResult(null);
    setProgressMessage('Starting...');

    try {
      const genResult = await generateDeck(archetypeId, mode, {
        collection,
        budgetThreshold: options.budgetThreshold ?? 5,
        onProgress: progressCallback,
      });

      if (mountedRef.current) {
        setResult(genResult);
        setProgressMessage('');
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err.message || 'Generation failed');
        setProgressMessage('');
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [collection, progressCallback]);

  /**
   * Generate a deck built around a specific card.
   *
   * @param {object} card - Full card object (from Scryfall search or collection)
   * @param {string} format - The format to build for
   * @param {'bestPossible'|'collectionOnly'|'budgetSmart'} mode
   * @param {object} [options]
   */
  const generateAround = useCallback(async (card, format, mode, options = {}) => {
    setLoading(true);
    setError(null);
    setResult(null);
    setProgressMessage('Starting...');

    try {
      const genResult = await generateAroundCard(card, format, mode, {
        collection,
        budgetThreshold: options.budgetThreshold ?? 5,
        onProgress: progressCallback,
      });

      if (mountedRef.current) {
        setResult(genResult);
        setProgressMessage('');
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err.message || 'Generation failed');
        setProgressMessage('');
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [collection, progressCallback]);

  const reset = useCallback(() => {
    setResult(null);
    setError(null);
    setProgressMessage('');
  }, []);

  return {
    archetypes,
    archetypeFormats,
    result,
    loading,
    error,
    progressMessage,
    generate,
    generateAround,
    reset,
    filterArchetypes,
  };
}

export default useDeckGenerator;
