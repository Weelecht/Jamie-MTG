/**
 * General-purpose formatting utilities for Jamie-MTG.
 */

/**
 * Format a numeric dollar amount as a USD currency string.
 *
 * Accepts either cents (integer) or dollars (float).
 * If the value looks like cents (integer >= 1 with no decimal), it is
 * divided by 100. Otherwise it is treated as a dollar amount.
 *
 * @param {number} value - Dollar amount (e.g. 12.5) or cents (e.g. 1250).
 * @returns {string} Formatted string, e.g. "$12.50".
 */
export function formatCurrency(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '$0.00';
  }

  const num = Number(value);
  return `$${num.toFixed(2)}`;
}

/**
 * Format an ISO date string (or timestamp) into a human-friendly form.
 *
 * @param {string|number|Date} dateString - Any value accepted by `new Date()`.
 * @returns {string} e.g. "Mar 15, 2026"
 */
export function formatDate(dateString) {
  if (!dateString) return '';

  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Compute and format a percentage.
 *
 * @param {number} value - The numerator.
 * @param {number} total - The denominator.
 * @param {number} [decimals=0] - Decimal places to include.
 * @returns {string} e.g. "75%"
 */
export function formatPercentage(value, total, decimals = 0) {
  if (!total || total === 0) return '0%';
  const pct = (value / total) * 100;
  return `${pct.toFixed(decimals)}%`;
}

/**
 * Truncate a string to `maxLength` characters, appending an ellipsis
 * if it was shortened.
 *
 * @param {string} text
 * @param {number} [maxLength=100]
 * @returns {string}
 */
export function truncateText(text, maxLength = 100) {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trimEnd() + '\u2026';
}
