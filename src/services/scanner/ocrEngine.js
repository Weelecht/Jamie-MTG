/**
 * Tesseract.js OCR wrapper with lazy loading.
 *
 * tesseract.js is NOT listed as a project dependency -- it is loaded
 * dynamically at runtime via `import()`. If it is not installed the
 * engine will throw a clear error rather than crashing at module load.
 *
 * Usage:
 *   const engine = await initializeOCR();
 *   const text = await recognizeCardName(imageData);
 *   await terminateOCR();
 */

let worker = null;
let tesseractModule = null;

// ---------------------------------------------------------------------------
// Image preprocessing helpers
// ---------------------------------------------------------------------------

/**
 * Crop an ImageData to the top portion where the card name usually appears.
 *
 * On a standard MTG card, the name is in roughly the top 20% of the frame.
 *
 * @param {ImageData} imageData - Full frame ImageData.
 * @param {number} [fraction=0.20] - Fraction of height to keep from the top.
 * @returns {ImageData} Cropped ImageData.
 */
function cropToTop(imageData, fraction = 0.20) {
  const { width, height, data } = imageData;
  const cropHeight = Math.round(height * fraction);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = cropHeight;

  const ctx = canvas.getContext('2d');

  // Put the full image then re-extract the cropped portion.
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = width;
  tempCanvas.height = height;
  const tempCtx = tempCanvas.getContext('2d');
  const tempImageData = new ImageData(new Uint8ClampedArray(data), width, height);
  tempCtx.putImageData(tempImageData, 0, 0);

  ctx.drawImage(tempCanvas, 0, 0, width, cropHeight, 0, 0, width, cropHeight);

  return ctx.getImageData(0, 0, width, cropHeight);
}

/**
 * Convert ImageData to grayscale and apply a binary threshold for better
 * OCR accuracy. Modifies the ImageData in place and returns it.
 *
 * @param {ImageData} imageData
 * @param {number} [threshold=128] - Pixel luminance threshold (0-255).
 * @returns {ImageData}
 */
function preprocessForOCR(imageData, threshold = 128) {
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    // Luminance (weighted average).
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    // Binary threshold.
    const value = gray >= threshold ? 255 : 0;

    data[i] = value;     // R
    data[i + 1] = value; // G
    data[i + 2] = value; // B
    // Alpha stays the same.
  }

  return imageData;
}

/**
 * Convert ImageData to a Blob URL that Tesseract can consume.
 *
 * @param {ImageData} imageData
 * @returns {string} Object URL pointing to a PNG blob.
 */
function imageDataToObjectUrl(imageData) {
  const canvas = document.createElement('canvas');
  canvas.width = imageData.width;
  canvas.height = imageData.height;

  const ctx = canvas.getContext('2d');
  ctx.putImageData(imageData, 0, 0);

  // Return as data URL (synchronous, avoids async blob conversion).
  return canvas.toDataURL('image/png');
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Dynamically import tesseract.js and create an OCR worker.
 *
 * This must be called before `recognizeCardName`. If tesseract.js is not
 * installed, an error with a helpful message is thrown.
 *
 * @returns {Promise<object>} The initialized worker (also stored internally).
 */
export async function initializeOCR() {
  if (worker) return worker;

  try {
    // Use a variable to prevent Vite/Rollup from trying to resolve at build time.
    const moduleName = 'tesseract.js';
    tesseractModule = await import(/* @vite-ignore */ moduleName);
  } catch {
    throw new Error(
      'tesseract.js is not installed. Run `npm install tesseract.js` to enable OCR scanning.',
    );
  }

  const { createWorker } = tesseractModule;

  worker = await createWorker('eng', 1, {
    // Reduce logging noise.
    logger: () => {},
  });

  return worker;
}

/**
 * Run OCR on an image to extract the card name.
 *
 * The image is cropped to the top 20% (where the card name appears),
 * preprocessed (grayscale + threshold), and then fed to Tesseract.
 *
 * @param {ImageData} imageData - Full-frame image data from the camera.
 * @returns {Promise<string>} The recognized text, cleaned up.
 * @throws {Error} If the OCR engine has not been initialized.
 */
export async function recognizeCardName(imageData) {
  if (!worker) {
    throw new Error('OCR engine not initialized. Call initializeOCR() first.');
  }

  // Step 1: Crop to the name region (top 20%).
  const cropped = cropToTop(imageData, 0.20);

  // Step 2: Preprocess for better OCR accuracy.
  const processed = preprocessForOCR(cropped, 128);

  // Step 3: Convert to a format Tesseract can read.
  const imageUrl = imageDataToObjectUrl(processed);

  // Step 4: Run OCR.
  const { data } = await worker.recognize(imageUrl);
  const rawText = data.text ?? '';

  // Step 5: Clean up the result.
  return cleanOCRText(rawText);
}

/**
 * Clean up raw OCR output for card name matching.
 *
 * - Remove non-alphanumeric characters (except spaces, hyphens, apostrophes, commas).
 * - Collapse whitespace.
 * - Trim.
 *
 * @param {string} text
 * @returns {string}
 */
function cleanOCRText(text) {
  return text
    .replace(/[^a-zA-Z0-9\s\-',]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Terminate the OCR worker and free resources.
 */
export async function terminateOCR() {
  if (worker) {
    try {
      await worker.terminate();
    } catch {
      // Ignore termination errors.
    }
    worker = null;
  }

  tesseractModule = null;
}

/**
 * Check whether the OCR engine is currently initialized.
 *
 * @returns {boolean}
 */
export function isOCRReady() {
  return worker !== null;
}

export default {
  initializeOCR,
  recognizeCardName,
  terminateOCR,
  isOCRReady,
};
