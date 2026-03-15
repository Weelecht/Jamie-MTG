/**
 * Token-bucket rate limiter for Scryfall API.
 *
 * Scryfall asks for a maximum of 10 requests per second.
 * We use a token bucket that holds up to 10 tokens and refills
 * at a rate of 10 tokens/second (one token every 100 ms).
 *
 * Callers that exceed the bucket capacity are queued and
 * processed in FIFO order as tokens become available.
 */

const MAX_TOKENS = 10;
const REFILL_INTERVAL_MS = 100; // 1 token every 100 ms = 10 tokens/sec

let tokens = MAX_TOKENS;
let lastRefill = Date.now();
const queue = [];
let draining = false;

/**
 * Refill tokens based on elapsed time since the last refill.
 */
function refill() {
  const now = Date.now();
  const elapsed = now - lastRefill;
  const newTokens = Math.floor(elapsed / REFILL_INTERVAL_MS);

  if (newTokens > 0) {
    tokens = Math.min(MAX_TOKENS, tokens + newTokens);
    lastRefill = now;
  }
}

/**
 * Process the internal request queue, dispatching one fetch per
 * available token. When tokens run out, schedules itself to
 * retry after the next refill interval.
 */
function drain() {
  if (draining) return;
  draining = true;

  const process = () => {
    refill();

    while (queue.length > 0 && tokens > 0) {
      tokens -= 1;
      const { url, options, resolve, reject } = queue.shift();

      fetch(url, options).then(resolve).catch(reject);
    }

    if (queue.length > 0) {
      setTimeout(process, REFILL_INTERVAL_MS);
    } else {
      draining = false;
    }
  };

  process();
}

/**
 * Perform a fetch that respects Scryfall's 10 req/s rate limit.
 *
 * Behaves identically to the native `fetch()` API but throttles
 * outgoing requests through a token-bucket queue.
 *
 * @param {string} url  - The URL to fetch.
 * @param {RequestInit} [options] - Standard fetch options.
 * @returns {Promise<Response>}
 */
export function rateLimitedFetch(url, options = {}) {
  return new Promise((resolve, reject) => {
    queue.push({ url, options, resolve, reject });
    drain();
  });
}

/**
 * Return the current number of queued requests (useful for diagnostics).
 */
export function getQueueDepth() {
  return queue.length;
}

export default rateLimitedFetch;
