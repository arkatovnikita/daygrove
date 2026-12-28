import styles from './App.module.css';
import { ServiceList } from './services/ServiceList.tsx';

export function App() {
  return (
    <main className={styles.page}>
      <h1 className={styles.title}>Daygrove</h1>
      <p className={styles.subtitle}>Appointment booking for a dental clinic</p>
      <ServiceList />
    </main>
  );
}
