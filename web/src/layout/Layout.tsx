import { Link, NavLink, Outlet } from 'react-router';
import { useAuth } from '../auth/use-auth.ts';
import styles from './Layout.module.css';

const guestMenu = [
  { to: '/login', label: 'Log in' },
  { to: '/register', label: 'Sign up' },
];

export function Layout() {
  const { user, isPending, logOut } = useAuth();

  return (
    <>
      <header className={styles.header}>
        <div className={styles.bar}>
          <Link to="/" className={styles.brand}>
            Daygrove
          </Link>
          <nav aria-label="Main">
            <ul className={styles.menu}>
              <li>
                <NavLink to="/" className={linkClass}>
                  Services
                </NavLink>
              </li>
              <li>
                <NavLink to="/book" className={linkClass}>
                  Book a visit
                </NavLink>
              </li>
              {user?.role === 'client' && (
                <li>
                  <NavLink to="/appointments" className={linkClass}>
                    My appointments
                  </NavLink>
                </li>
              )}
              {user?.role === 'doctor' && (
                <li>
                  <NavLink to="/my-day" className={linkClass}>
                    My day
                  </NavLink>
                </li>
              )}
              {user?.role === 'admin' && (
                <li>
                  <NavLink to="/calendar" className={linkClass}>
                    Calendar
                  </NavLink>
                </li>
              )}
              {!isPending &&
                user === null &&
                guestMenu.map((item) => (
                  <li key={item.to}>
                    <NavLink to={item.to} className={linkClass}>
                      {item.label}
                    </NavLink>
                  </li>
                ))}
              {user !== null && (
                <>
                  <li className={styles.user}>{user.name}</li>
                  <li>
                    <button
                      type="button"
                      className={styles.link}
                      onClick={logOut}
                    >
                      Log out
                    </button>
                  </li>
                </>
              )}
            </ul>
          </nav>
        </div>
      </header>
      <p role="note" className={styles.demo}>
        Demo — Daygrove is a fictional clinic. No real appointments are made.
        Data is reset every night.
      </p>
      <main className={styles.page}>
        <Outlet />
      </main>
    </>
  );
}

function linkClass({ isActive }: { isActive: boolean }) {
  return isActive ? `${styles.link} ${styles.active}` : styles.link;
}
