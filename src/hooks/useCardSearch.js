import { useState, useRef, useCallback, useEffect } from 'react';
import { searchCards, autocompleteCards } from '../services/api/scryfall.js';

/**
 * Custom hook for searching cards via the Scryfall API.
 *
 * Features:
 *  - Debounced full-text search (300 ms)
 *  - Autocomplete suggestions as the user types
 *  - Loading / error state management
 *  - Automatic cleanup of stale requests
 *
 * @param {string} [initialQuery=''] - Optional initial search query.
 * @returns {{
 *   query: string,
 *   results: object[],
 *   suggestions: string[],
 *   loading: boolean,
 *   error: string|null,
 *   search: (q: string) => void,
 *   autocomplete: (q: string) => void,
 *   clearResults: () => void,
 *   clearSuggestions: () => void,
 *   loadMore: () => Promise<void>,
 *   hasMore: boolean,
 * }}
 */
export function useCardSearch(initialQuery = '') {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [totalCards, setTotalCards] = useState(0);

  // Track the current page for pagination.
  const pageRef = useRef(1);

  // Keep a reference to the active query so stale responses are discarded.
  const activeQueryRef = useRef('');

  // Debounce timers.
  const searchTimerRef = useRef(null);
  const autocompleteTimerRef = useRef(null);

  // Abort controller for in-flight requests (conceptual -- we cancel by
  // ignoring stale responses since Scryfall service doesn't support
  // AbortController directly).
  const requestIdRef = useRef(0);

  /**
   * Internal: execute the actual Scryfall search.
   */
  const executeSearch = useCallback(async (q, page = 1) => {
    if (!q || q.trim().length === 0) {
      setResults([]);
      setHasMore(false);
      setTotalCards(0);
      setLoading(false);
      return;
    }

    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    activeQueryRef.current = q;
    pageRef.current = page;

    try {
      const data = await searchCards(q, { page });

      // Discard stale responses.
      if (requestIdRef.current !== requestId) return;

      if (page === 1) {
        setResults(data.cards);
      } else {
        setResults((prev) => [...prev, ...data.cards]);
      }

      setHasMore(data.hasMore);
      setTotalCards(data.totalCards);
    } catch (err) {
      // Discard errors from stale requests.
      if (requestIdRef.current !== requestId) return;

      // Scryfall returns 404 when no cards match -- treat as empty results.
      if (err.message && err.message.includes('404')) {
        setResults([]);
        setHasMore(false);
        setTotalCards(0);
      } else {
        setError(err.message || 'Search failed');
      }
    } finally {
      if (requestIdRef.current === requestId) {
        setLoading(false);
      }
    }
  }, []);

  /**
   * Debounced search -- waits 300 ms after the last call before firing.
   *
   * @param {string} q - Scryfall search query.
   */
  const search = useCallback(
    (q) => {
      setQuery(q);

      if (searchTimerRef.current) {
        clearTimeout(searchTimerRef.current);
      }

      if (!q || q.trim().length < 2) {
        setResults([]);
        setHasMore(false);
        setTotalCards(0);
        setLoading(false);
        return;
      }

      setLoading(true);

      searchTimerRef.current = setTimeout(() => {
        executeSearch(q, 1);
      }, 300);
    },
    [executeSearch],
  );

  /**
   * Load the next page of search results.
   */
  const loadMore = useCallback(async () => {
    if (!hasMore || loading) return;
    await executeSearch(activeQueryRef.current, pageRef.current + 1);
  }, [hasMore, loading, executeSearch]);

  /**
   * Fetch autocomplete suggestions (debounced at 300 ms).
   *
   * @param {string} q - Partial card name (minimum 2 characters).
   */
  const autocomplete = useCallback((q) => {
    if (autocompleteTimerRef.current) {
      clearTimeout(autocompleteTimerRef.current);
    }

    if (!q || q.trim().length < 2) {
      setSuggestions([]);
      return;
    }

    autocompleteTimerRef.current = setTimeout(async () => {
      try {
        const names = await autocompleteCards(q);
        setSuggestions(names);
      } catch {
        // Autocomplete failures are non-critical; silently ignore.
        setSuggestions([]);
      }
    }, 300);
  }, []);

  /**
   * Clear search results.
   */
  const clearResults = useCallback(() => {
    setResults([]);
    setHasMore(false);
    setTotalCards(0);
    setError(null);
    setQuery('');
    activeQueryRef.current = '';
  }, []);

  /**
   * Clear autocomplete suggestions.
   */
  const clearSuggestions = useCallback(() => {
    setSuggestions([]);
  }, []);

  // Cleanup timers on unmount.
  useEffect(() => {
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
      if (autocompleteTimerRef.current) clearTimeout(autocompleteTimerRef.current);
      // Invalidate any in-flight requests.
      requestIdRef.current += 1;
    };
  }, []);

  return {
    query,
    results,
    suggestions,
    loading,
    error,
    totalCards,
    hasMore,
    search,
    autocomplete,
    loadMore,
    clearResults,
    clearSuggestions,
  };
}
