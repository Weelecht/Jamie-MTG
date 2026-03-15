import styles from './LoadingSpinner.module.css';

export default function LoadingSpinner({ size = 'md' }) {
  const classNames = [styles.spinner, styles[size]].join(' ');

  return (
    <div className={classNames} role="status" aria-label="Loading">
      <span className={styles.srOnly}>Loading...</span>
    </div>
  );
}
