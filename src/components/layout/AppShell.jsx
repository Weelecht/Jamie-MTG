import { Outlet } from 'react-router';
import NavBar from './NavBar';
import BottomTabs from './BottomTabs';
import Toast from '../shared/Toast';
import styles from './AppShell.module.css';

export default function AppShell() {
  return (
    <div className={styles.shell}>
      <NavBar />
      <main className={styles.main}>
        <Outlet />
      </main>
      <BottomTabs />
      <Toast />
    </div>
  );
}
