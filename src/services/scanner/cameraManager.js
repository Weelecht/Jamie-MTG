/**
 * Camera management service.
 *
 * Provides low-level camera access utilities for the card scanner feature.
 * This service is framework-agnostic; the useCamera hook wraps it with
 * React state management.
 */

/**
 * Request access to a camera and return the MediaStream.
 *
 * @param {string} [facingMode='environment'] - Preferred camera facing mode.
 *   Use 'environment' for the rear camera (mobile scanning) or 'user' for
 *   the front-facing camera.
 * @returns {Promise<MediaStream>} The media stream from the camera.
 * @throws {Error} If camera access is not supported or permission is denied.
 */
export async function requestCamera(facingMode = 'environment') {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('Camera access is not supported in this browser.');
  }

  const constraints = {
    video: {
      facingMode: { ideal: facingMode },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
    },
    audio: false,
  };

  try {
    return await navigator.mediaDevices.getUserMedia(constraints);
  } catch (err) {
    // If the facing mode constraint is too strict, try without it.
    if (err.name === 'OverconstrainedError') {
      return await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
    }
    throw err;
  }
}

/**
 * Stop all tracks on a MediaStream.
 *
 * @param {MediaStream|null} stream - The stream to stop.
 */
export function stopCamera(stream) {
  if (!stream) return;

  stream.getTracks().forEach((track) => {
    track.stop();
  });
}

/**
 * Capture the current frame from a video element and return it as ImageData.
 *
 * The video element must already be playing (readyState >= 2).
 *
 * @param {HTMLVideoElement} videoElement - The <video> DOM element.
 * @returns {ImageData|null} The captured frame, or null if the video isn't ready.
 */
export function captureFrame(videoElement) {
  if (!videoElement || videoElement.readyState < 2) {
    return null;
  }

  const { videoWidth, videoHeight } = videoElement;
  if (videoWidth === 0 || videoHeight === 0) return null;

  const canvas = document.createElement('canvas');
  canvas.width = videoWidth;
  canvas.height = videoHeight;

  const ctx = canvas.getContext('2d');
  ctx.drawImage(videoElement, 0, 0, videoWidth, videoHeight);

  return ctx.getImageData(0, 0, videoWidth, videoHeight);
}

/**
 * Enumerate available video input devices (cameras).
 *
 * Note: On some browsers, device labels are only available after the user
 * has granted camera permission at least once.
 *
 * @returns {Promise<Array<{deviceId: string, label: string}>>}
 */
export async function getAvailableCameras() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
    return [];
  }

  try {
    const devices = await navigator.mediaDevices.enumerateDevices();

    return devices
      .filter((device) => device.kind === 'videoinput')
      .map((device, index) => ({
        deviceId: device.deviceId,
        label: device.label || `Camera ${index + 1}`,
      }));
  } catch {
    return [];
  }
}

/**
 * Request a specific camera by device ID.
 *
 * @param {string} deviceId - The device ID from getAvailableCameras().
 * @returns {Promise<MediaStream>}
 */
export async function requestCameraById(deviceId) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('Camera access is not supported in this browser.');
  }

  return await navigator.mediaDevices.getUserMedia({
    video: {
      deviceId: { exact: deviceId },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
    },
    audio: false,
  });
}

export default {
  requestCamera,
  stopCamera,
  captureFrame,
  getAvailableCameras,
  requestCameraById,
};
