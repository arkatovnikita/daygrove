import { Link } from 'react-router';
import styles from './pages.module.css';

export function NotFoundPage() {
  return (
    <>
      <h1 className={styles.title}>Page not found</h1>
      <p className={styles.lead}>
        There is no page at this address.{' '}
        <Link to="/">Go to the home page</Link>
      </p>
    </>
  );
}
