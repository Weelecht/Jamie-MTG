/**
 * Parse a plain-text card list into mainboard and sideboard arrays.
 *
 * Supported line formats:
 *   4 Lightning Bolt
 *   4x Lightning Bolt
 *   4X Lightning Bolt
 *   Lightning Bolt            (quantity defaults to 1)
 *
 * Sideboard markers:
 *   Lines starting with "Sideboard:" or "SB:" (case-insensitive) switch
 *   all subsequent cards to the sideboard. A blank line after a
 *   non-sideboard marker also flips to sideboard (Arena-style export).
 *
 * Comments (lines starting with //) and blank lines are ignored.
 *
 * @param {string} text - Raw card list text.
 * @returns {{ mainboard: Array<{name: string, quantity: number}>,
 *             sideboard: Array<{name: string, quantity: number}> }}
 */
export function parseCardList(text) {
  const mainboard = [];
  const sideboard = [];
  let currentBoard = mainboard;
  let prevLineWasBlank = false;
  let hasSeenCard = false;

  const lines = text.split(/\r?\n/);

  for (const raw of lines) {
    const line = raw.trim();

    // Blank line – in Arena exports the second block is the sideboard.
    if (line === '') {
      if (hasSeenCard) {
        prevLineWasBlank = true;
      }
      continue;
    }

    // Skip comments.
    if (line.startsWith('//')) {
      continue;
    }

    // Sideboard markers.
    if (/^(sideboard|sb)\s*:/i.test(line)) {
      currentBoard = sideboard;

      // The marker line may also contain a card: "SB: 2 Negate"
      const afterMarker = line.replace(/^(sideboard|sb)\s*:\s*/i, '').trim();
      if (afterMarker) {
        const entry = parseLine(afterMarker);
        if (entry) {
          sideboard.push(entry);
          hasSeenCard = true;
        }
      }
      continue;
    }

    // Mainboard marker (some exports include "Mainboard:" or "Main:").
    if (/^(mainboard|main|deck)\s*:/i.test(line)) {
      currentBoard = mainboard;
      continue;
    }

    // Companion / Commander markers – treat as mainboard.
    if (/^(companion|commander)\s*:/i.test(line)) {
      currentBoard = mainboard;
      continue;
    }

    // Arena-style blank-line separation: switch to sideboard.
    if (prevLineWasBlank && currentBoard === mainboard && hasSeenCard) {
      currentBoard = sideboard;
    }
    prevLineWasBlank = false;

    const entry = parseLine(line);
    if (entry) {
      currentBoard.push(entry);
      hasSeenCard = true;
    }
  }

  return { mainboard, sideboard };
}

/**
 * Parse a single non-marker line into { name, quantity }.
 * Returns null when the line cannot be parsed.
 */
function parseLine(line) {
  // Pattern: optional quantity (digits), optional "x", then the card name.
  // Examples: "4 Lightning Bolt", "4x Lightning Bolt", "Lightning Bolt"
  const match = line.match(/^(\d+)\s*[xX]?\s+(.+)$/);

  if (match) {
    const quantity = parseInt(match[1], 10);
    const name = cleanName(match[2]);
    if (name) return { name, quantity };
  }

  // No leading number – treat the entire line as a card name with qty 1.
  const name = cleanName(line);
  if (name) return { name, quantity: 1 };

  return null;
}

/**
 * Strip set codes, collector numbers, tags, and other suffixes that
 * exporters append after the card name.
 *
 *   "Lightning Bolt (LEB) 162"                        ->  "Lightning Bolt"
 *   "Abundant Harvest (cmm) 269 [Draw] ^Have,#37d67a^" ->  "Abundant Harvest"
 *   "Imperious Perfect (fdn) 719 *F* [Tokens]"        ->  "Imperious Perfect"
 */
function cleanName(raw) {
  let name = raw.trim();

  // Remove ^...^ tags (Archidekt ownership/color tags).
  name = name.replace(/\s*\^[^^]*\^/g, '').trim();

  // Remove all [...] bracket suffixes (category tags).
  name = name.replace(/\s*\[[^\]]*\]/g, '').trim();

  // Remove foil indicators (*F*, ***, etc.).
  name = name.replace(/\s*\*[^*]*\*/g, '').trim();

  // Remove (set) collector-number pattern.
  name = name.replace(/\s*\([^)]*\)\s*[\w-]*/g, '').trim();

  // Strip back face of double-faced/split cards (front face only).
  name = name.replace(/\s*\/\/\s*.+$/, '').trim();

  // Remove any remaining trailing bare numbers.
  name = name.replace(/\s+\d+\s*$/, '').trim();

  return name || null;
}

export default parseCardList;
