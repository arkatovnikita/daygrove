import { Link } from 'react-router';
import { formatDuration, formatPrice } from './format.ts';
import styles from './ServiceList.module.css';
import { useServices } from './use-services.ts';

export function ServiceList() {
  const { data: services, error, isPending } = useServices();

  if (isPending) {
    return <p role="status">Loading services…</p>;
  }

  if (error !== null) {
    return (
      <p role="alert" className={styles.error}>
        Could not load services: {error.message}
      </p>
    );
  }

  return (
    <section aria-labelledby="services-title">
      <h2 id="services-title" className={styles.title}>
        Services
      </h2>
      <ul className={styles.list}>
        {services.map((service) => (
          <li key={service.id} className={styles.item}>
            <span className={styles.name}>{service.name}</span>
            <span className={styles.duration}>
              {formatDuration(service.durationMinutes)}
            </span>
            <span className={styles.price}>
              {formatPrice(service.pricePence)}
            </span>
            {service.available ? (
              <Link
                to={`/book?serviceId=${service.id}`}
                className={styles.book}
                aria-label={`Book ${service.name}`}
              >
                Book
              </Link>
            ) : (
              <span className={styles.unavailable}>Not available yet</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
