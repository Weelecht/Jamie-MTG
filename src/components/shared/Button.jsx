import { forwardRef } from 'react';
import styles from './Button.module.css';

const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', children, className, disabled, onClick, ...rest },
  ref
) {
  const classNames = [
    styles.button,
    styles[variant],
    styles[size],
    disabled ? styles.disabled : '',
    className || '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      ref={ref}
      className={classNames}
      disabled={disabled}
      onClick={onClick}
      {...rest}
    >
      {children}
    </button>
  );
});

export default Button;
