import { Link, NavLink, Outlet } from 'react-router';
import styles from './Layout.module.css';

const menu = [
  { to: '/', label: 'Services' },
  { to: '/login', label: 'Log in' },
  { to: '/register', label: 'Sign up' },
];

export function Layout() {
  return (
    <>
      <header className={styles.header}>
        <div className={styles.bar}>
          <Link to="/" className={styles.brand}>
            Daygrove
          </Link>
          <nav aria-label="Main">
            <ul className={styles.menu}>
              {menu.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    className={({ isActive }) =>
                      isActive ? `${styles.link} ${styles.active}` : styles.link
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      <p role="note" className={styles.demo}>
        Demo — Daygrove is a fictional clinic. No real appointments are made.
      </p>
      <main className={styles.page}>
        <Outlet />
      </main>
    </>
  );
}
