/**
 * Auto-detect whether a block of text is a CSV card list or a plain-text
 * card list so the correct parser can be invoked.
 *
 * Heuristics (evaluated in order):
 *   1. If the first non-empty line contains commas and looks like a header
 *      row with known column names -> CSV.
 *   2. If at least 50 % of non-empty lines contain commas -> CSV.
 *   3. Otherwise -> plain text list.
 *
 * @param {string} text - The raw input.
 * @returns {'csv' | 'text'}
 */
export function detectFormat(text) {
  if (!text || typeof text !== 'string') return 'text';

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('//'));

  if (lines.length === 0) return 'text';

  // ------------------------------------------------------------------
  // 1. Inspect the first line for CSV-style headers.
  // ------------------------------------------------------------------
  const firstLine = lines[0].toLowerCase();

  const CSV_HEADER_KEYWORDS = [
    'name',
    'card',
    'quantity',
    'qty',
    'count',
    'set',
    'edition',
    'collector',
    'foil',
    'finish',
    'printing',
  ];

  const firstLineFields = firstLine.split(',').map((f) => f.trim());

  if (firstLineFields.length >= 2) {
    const matchedHeaders = firstLineFields.filter((field) =>
      CSV_HEADER_KEYWORDS.some((kw) => field.includes(kw)),
    );

    // If the first line has at least two recognisable header names, it's CSV.
    if (matchedHeaders.length >= 2) {
      return 'csv';
    }
  }

  // ------------------------------------------------------------------
  // 2. Tab-separated variant – some tools export TSV.
  // ------------------------------------------------------------------
  const firstLineTabs = firstLine.split('\t').map((f) => f.trim());
  if (firstLineTabs.length >= 2) {
    const matchedTsvHeaders = firstLineTabs.filter((field) =>
      CSV_HEADER_KEYWORDS.some((kw) => field.includes(kw)),
    );
    if (matchedTsvHeaders.length >= 2) {
      return 'csv';
    }
  }

  // ------------------------------------------------------------------
  // 3. Percentage of lines with commas (skip the first line).
  // ------------------------------------------------------------------
  const dataLines = lines.slice(1);
  if (dataLines.length > 0) {
    const commaLines = dataLines.filter((l) => l.includes(',')).length;
    if (commaLines / dataLines.length >= 0.5) {
      return 'csv';
    }
  }

  // ------------------------------------------------------------------
  // 4. Default: plain-text card list.
  // ------------------------------------------------------------------
  return 'text';
}

export default detectFormat;
