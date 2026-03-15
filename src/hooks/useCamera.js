import { useState, useCallback, useRef, useEffect } from 'react';

/**
 * Custom hook for managing camera access (used by the card scanner feature).
 *
 * Provides methods to start/stop the camera and capture individual frames
 * from a video element. Automatically cleans up the media stream on unmount.
 *
 * @returns {{
 *   stream: MediaStream|null,
 *   error: string|null,
 *   isActive: boolean,
 *   startCamera: (facingMode?: string) => Promise<void>,
 *   stopCamera: () => void,
 *   captureFrame: (videoRef: React.RefObject<HTMLVideoElement>) => ImageData|null,
 * }}
 */
export function useCamera() {
  const [stream, setStream] = useState(null);
  const [error, setError] = useState(null);
  const [isActive, setIsActive] = useState(false);

  // Keep a ref to the current stream so cleanup always uses the latest value.
  const streamRef = useRef(null);

  /**
   * Stop all tracks on the current media stream and reset state.
   */
  const stopCamera = useCallback(() => {
    const currentStream = streamRef.current;
    if (currentStream) {
      currentStream.getTracks().forEach((track) => {
        track.stop();
      });
    }

    streamRef.current = null;
    setStream(null);
    setIsActive(false);
  }, []);

  /**
   * Request camera access via getUserMedia.
   *
   * @param {string} [facingMode='environment'] - Camera facing mode.
   *   Use 'environment' for the rear camera (mobile) or 'user' for the
   *   front-facing camera.
   */
  const startCamera = useCallback(
    async (facingMode = 'environment') => {
      // Stop any existing stream before starting a new one.
      stopCamera();
      setError(null);

      // Check for browser support.
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError('Camera access is not supported in this browser.');
        return;
      }

      const constraints = {
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      };

      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);

        streamRef.current = mediaStream;
        setStream(mediaStream);
        setIsActive(true);
        setError(null);
      } catch (err) {
        let message;

        switch (err.name) {
          case 'NotAllowedError':
            message = 'Camera permission denied. Please allow camera access and try again.';
            break;
          case 'NotFoundError':
            message = 'No camera found on this device.';
            break;
          case 'NotReadableError':
            message = 'Camera is already in use by another application.';
            break;
          case 'OverconstrainedError':
            message = 'Camera does not meet the requested constraints. Trying fallback...';
            // Retry without the facing mode constraint.
            try {
              const fallbackStream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: false,
              });
              streamRef.current = fallbackStream;
              setStream(fallbackStream);
              setIsActive(true);
              setError(null);
              return;
            } catch {
              message = 'Could not access any camera on this device.';
            }
            break;
          default:
            message = `Camera error: ${err.message || err.name}`;
        }

        setError(message);
        setIsActive(false);
      }
    },
    [stopCamera],
  );

  /**
   * Capture the current frame from a video element as ImageData.
   *
   * @param {React.RefObject<HTMLVideoElement>} videoRef - Ref to the <video> element.
   * @returns {ImageData|null} The captured frame, or null on failure.
   */
  const captureFrame = useCallback((videoRef) => {
    const video = videoRef?.current ?? videoRef;

    if (!video || video.readyState < 2) {
      // Video isn't ready yet (HAVE_CURRENT_DATA = 2).
      return null;
    }

    const { videoWidth, videoHeight } = video;

    if (videoWidth === 0 || videoHeight === 0) {
      return null;
    }

    try {
      const canvas = document.createElement('canvas');
      canvas.width = videoWidth;
      canvas.height = videoHeight;

      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, videoWidth, videoHeight);

      return ctx.getImageData(0, 0, videoWidth, videoHeight);
    } catch (err) {
      console.error('[useCamera] captureFrame failed:', err);
      return null;
    }
  }, []);

  // Clean up media stream when the component unmounts.
  useEffect(() => {
    return () => {
      const currentStream = streamRef.current;
      if (currentStream) {
        currentStream.getTracks().forEach((track) => {
          track.stop();
        });
        streamRef.current = null;
      }
    };
  }, []);

  return {
    stream,
    error,
    isActive,
    startCamera,
    stopCamera,
    captureFrame,
  };
}
