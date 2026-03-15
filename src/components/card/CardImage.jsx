import { useState, useCallback } from 'react';
import styles from './CardImage.module.css';

const SIZE_MAP = {
  small: 'small',
  normal: 'normal',
  large: 'large',
};

function getImageUri(card, size) {
  const sizeKey = SIZE_MAP[size] || 'normal';

  // Support both snake_case (raw Scryfall) and camelCase (our normalized records)
  const uris = card?.image_uris ?? card?.imageUris;
  const faces = card?.card_faces ?? card?.cardFaces;

  if (uris?.[sizeKey]) {
    return uris[sizeKey];
  }

  if (faces?.length > 0) {
    const faceUris = faces[0]?.image_uris ?? faces[0]?.imageUris;
    if (faceUris?.[sizeKey]) {
      return faceUris[sizeKey];
    }
    if (faceUris?.normal) {
      return faceUris.normal;
    }
  }

  if (uris?.normal) {
    return uris.normal;
  }

  return null;
}

function CardImage({ card, size = 'normal' }) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  const handleLoad = useCallback(() => {
    setLoaded(true);
  }, []);

  const handleError = useCallback(() => {
    setError(true);
    setLoaded(true);
  }, []);

  const imageUrl = getImageUri(card, size);
  const alt = card?.name || 'MTG Card';

  return (
    <div className={`${styles.wrapper} ${styles[size]}`}>
      {!loaded && <div className={styles.skeleton} />}
      {imageUrl && !error ? (
        <img
          className={`${styles.image} ${loaded ? styles.visible : styles.hidden}`}
          src={imageUrl}
          alt={alt}
          loading="lazy"
          onLoad={handleLoad}
          onError={handleError}
          draggable={false}
        />
      ) : error ? (
        <div className={styles.fallback}>
          <span className={styles.fallbackText}>{alt}</span>
        </div>
      ) : null}
    </div>
  );
}

export default CardImage;
