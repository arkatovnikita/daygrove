import { ServiceList } from '../services/ServiceList.tsx';
import styles from './pages.module.css';

export function HomePage() {
  return (
    <>
      <h1 className={styles.title}>Welcome to Daygrove</h1>
      <p className={styles.lead}>Appointment booking for a dental clinic</p>
      <ServiceList />
    </>
  );
}
