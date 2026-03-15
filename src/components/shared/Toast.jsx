import useUIStore from '../../stores/useUIStore';
import styles from './Toast.module.css';

export default function Toast() {
  const toasts = useUIStore((s) => s.toasts);
  const removeToast = useUIStore((s) => s.removeToast);

  if (toasts.length === 0) return null;

  return (
    <div className={styles.container} aria-live="polite" aria-label="Notifications">
      {toasts.map((toast) => {
        const typeClass = styles[toast.type] || styles.info;
        return (
          <div key={toast.id} className={`${styles.toast} ${typeClass}`} role="alert">
            <span className={styles.icon}>
              {toast.type === 'success' && '\u2713'}
              {toast.type === 'error' && '!'}
              {toast.type === 'info' && 'i'}
            </span>
            <span className={styles.message}>{toast.message}</span>
            <button
              className={styles.closeButton}
              onClick={() => removeToast(toast.id)}
              aria-label="Dismiss notification"
              type="button"
            >
              &times;
            </button>
          </div>
        );
      })}
    </div>
  );
}
