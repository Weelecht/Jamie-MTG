import { NavLink } from 'react-router';
import styles from './BottomTabs.module.css';

const tabs = [
  { to: '/', label: 'Home', icon: '\u2302' },         // ⌂
  { to: '/collection', label: 'Collection', icon: '\u25A6' }, // ▦
  { to: '/decks', label: 'Decks', icon: '\u2606' },           // ☆
  { to: '/import', label: 'Import', icon: '\u21E9' },         // ⇩
  { to: '/builder', label: 'Builder', icon: '\u2630' },       // ☰
];

export default function BottomTabs() {
  return (
    <nav className={styles.tabs} aria-label="Mobile navigation">
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.to === '/'}
          className={({ isActive }) =>
            [styles.tab, isActive ? styles.active : ''].filter(Boolean).join(' ')
          }
        >
          <span className={styles.icon} aria-hidden="true">
            {tab.icon}
          </span>
          <span className={styles.label}>{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
