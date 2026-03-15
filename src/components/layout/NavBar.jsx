import { NavLink } from 'react-router';
import useUIStore from '../../stores/useUIStore';
import styles from './NavBar.module.css';

const navLinks = [
  { to: '/', label: 'Dashboard' },
  { to: '/collection', label: 'Collection' },
  { to: '/decks', label: 'Decks' },
  { to: '/import', label: 'Import' },
  { to: '/builder', label: 'Deck Builder' },
  { to: '/scanner', label: 'Scanner' },
];

export default function NavBar() {
  const theme = useUIStore((s) => s.theme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);

  return (
    <nav className={styles.nav} aria-label="Main navigation">
      <div className={styles.inner}>
        <NavLink to="/" className={styles.brand}>
          Jamie MTG
        </NavLink>

        <ul className={styles.links}>
          {navLinks.map((link) => (
            <li key={link.to}>
              <NavLink
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  [styles.link, isActive ? styles.active : ''].filter(Boolean).join(' ')
                }
              >
                {link.label}
              </NavLink>
            </li>
          ))}
        </ul>

        <button
          className={styles.themeToggle}
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          type="button"
        >
          {theme === 'dark' ? '\u263C' : '\u25D0'}
        </button>
      </div>
    </nav>
  );
}
