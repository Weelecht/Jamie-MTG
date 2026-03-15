/**
 * CSV card-list parser built on PapaParse.
 *
 * Accepts a CSV string (or File/Blob) whose first row contains headers.
 * Common column names are auto-detected and normalised so that callers
 * always receive a consistent shape.
 *
 * Returns:
 *   Array<{
 *     name: string,
 *     quantity: number,
 *     set: string | null,
 *     collectorNumber: string | null,
 *     foil: boolean,
 *   }>
 */

import Papa from 'papaparse';

// ---------------------------------------------------------------------------
// Header normalisation map – maps known variants to our canonical keys.
// ---------------------------------------------------------------------------

const HEADER_ALIASES = {
  // name
  name: 'name',
  card: 'name',
  card_name: 'name',
  cardname: 'name',
  'card name': 'name',

  // quantity
  quantity: 'quantity',
  qty: 'quantity',
  count: 'quantity',
  amount: 'quantity',
  '#': 'quantity',
  num: 'quantity',

  // set
  set: 'set',
  edition: 'set',
  set_code: 'set',
  setcode: 'set',
  'set code': 'set',
  expansion: 'set',

  // collector number
  collector_number: 'collectorNumber',
  collectornumber: 'collectorNumber',
  'collector number': 'collectorNumber',
  number: 'collectorNumber',
  card_number: 'collectorNumber',
  '#number': 'collectorNumber',

  // foil
  foil: 'foil',
  is_foil: 'foil',
  isfoil: 'foil',
  finish: 'foil',
  printing: 'foil',
};

/**
 * Normalise a raw header string to one of our canonical keys,
 * or return null if unrecognised.
 */
function normaliseHeader(raw) {
  const key = raw.trim().toLowerCase().replace(/[^a-z0-9#_ ]/g, '');
  return HEADER_ALIASES[key] ?? null;
}

/**
 * Determine whether a value should be interpreted as boolean true.
 */
function isTruthy(value) {
  if (value === undefined || value === null) return false;
  const v = String(value).trim().toLowerCase();
  return ['true', 'yes', '1', 'foil', 'etched'].includes(v);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Parse a CSV string into an array of card entries.
 *
 * @param {string} csvText - Raw CSV content.
 * @returns {Array<{ name: string, quantity: number, set: string|null, collectorNumber: string|null, foil: boolean }>}
 */
export function parseCSV(csvText) {
  // Strip BOM (Excel on Windows adds this)
  if (csvText.charCodeAt(0) === 0xFEFF) {
    csvText = csvText.slice(1);
  }

  const { data, errors } = Papa.parse(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });

  if (errors.length > 0 && data.length === 0) {
    throw new Error(`CSV parse error: ${errors[0].message}`);
  }

  // Build a mapping from raw CSV headers to our canonical keys.
  const rawHeaders = data.length > 0 ? Object.keys(data[0]) : [];
  const headerMap = {};
  rawHeaders.forEach((raw) => {
    const canonical = normaliseHeader(raw);
    if (canonical && !headerMap[canonical]) {
      headerMap[canonical] = raw;
    }
  });

  if (!headerMap.name) {
    throw new Error(
      'CSV is missing a recognisable "Name" column. ' +
        `Detected headers: ${rawHeaders.join(', ')}`,
    );
  }

  return data
    .map((row) => {
      const name = (row[headerMap.name] ?? '').trim();
      if (!name) return null;

      const rawQty = row[headerMap.quantity] ?? '1';
      const quantity = Math.max(1, parseInt(rawQty, 10) || 1);

      const set = headerMap.set ? (row[headerMap.set] ?? '').trim().toLowerCase() || null : null;

      const collectorNumber = headerMap.collectorNumber
        ? (row[headerMap.collectorNumber] ?? '').trim() || null
        : null;

      const foil = headerMap.foil ? isTruthy(row[headerMap.foil]) : false;

      return { name, quantity, set, collectorNumber, foil };
    })
    .filter(Boolean);
}

export default parseCSV;
