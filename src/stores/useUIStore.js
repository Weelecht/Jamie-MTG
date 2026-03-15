import { create } from 'zustand';

/**
 * Determine the initial theme.
 * 1. Check localStorage for a previously saved preference.
 * 2. Fall back to the system-level prefers-color-scheme media query.
 * 3. Default to 'light' if neither is available (e.g. SSR / test env).
 */
function getInitialTheme() {
  try {
    const stored = localStorage.getItem('theme');
    if (stored === 'dark' || stored === 'light') {
      return stored;
    }
  } catch {
    // localStorage may be unavailable (SSR, privacy mode, etc.)
  }

  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  return 'light';
}

/**
 * Apply the theme to the document root so CSS can react to it.
 */
function applyTheme(theme) {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
}

let toastCounter = 0;

const useUIStore = create((set, get) => {
  // Determine and immediately apply the initial theme.
  const initialTheme = getInitialTheme();
  applyTheme(initialTheme);

  return {
    // ──────────────────────────── Theme ────────────────────────────
    theme: initialTheme,

    toggleTheme() {
      const next = get().theme === 'light' ? 'dark' : 'light';
      applyTheme(next);
      try {
        localStorage.setItem('theme', next);
      } catch {
        // Silently ignore if localStorage is unavailable.
      }
      set({ theme: next });
    },

    // ──────────────────────────── Search ───────────────────────────
    searchQuery: '',

    setSearchQuery(query) {
      set({ searchQuery: query });
    },

    // ──────────────────────────── Toasts ───────────────────────────
    toasts: [],

    /**
     * Add a toast notification that auto-removes itself after 3 seconds.
     *
     * @param {string} message - The text to display.
     * @param {'success'|'error'|'info'} [type='info'] - Visual category.
     */
    addToast(message, type = 'info') {
      toastCounter += 1;
      const id = toastCounter;

      set((state) => ({
        toasts: [...state.toasts, { id, message, type }],
      }));

      // Auto-dismiss after 3 seconds.
      setTimeout(() => {
        get().removeToast(id);
      }, 3000);
    },

    removeToast(id) {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    },

    // ──────────────────────────── Modal ────────────────────────────
    modalContent: null,

    openModal(content) {
      set({ modalContent: content });
    },

    closeModal() {
      set({ modalContent: null });
    },
  };
});

export { useUIStore };
export default useUIStore;
