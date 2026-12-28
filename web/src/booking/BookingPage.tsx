import { useSearchParams } from 'react-router';
import styles from '../pages/pages.module.css';
import { formatDuration, formatPrice } from '../services/format.ts';
import { useServices } from '../services/use-services.ts';
import booking from './booking.module.css';
import { RadioCards } from './RadioCards.tsx';
import { readId } from './read-id.ts';
import { useDoctors } from './use-doctors.ts';

export function BookingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const services = useServices();

  const serviceId = readId(searchParams.get('serviceId'));
  const service =
    services.data?.find((candidate) => candidate.id === serviceId) ?? null;
  const doctors = useDoctors(service === null ? null : service.id);

  const doctorId = readId(searchParams.get('doctorId'));
  const doctor =
    doctors.data?.find((candidate) => candidate.id === doctorId) ?? null;

  function chooseService(id: number) {
    setSearchParams({ serviceId: String(id) });
  }

  function chooseDoctor(id: number) {
    if (service !== null) {
      setSearchParams({ serviceId: String(service.id), doctorId: String(id) });
    }
  }

  return (
    <>
      <h1 className={styles.title}>Book a visit</h1>

      {services.isPending && <p role="status">Loading services…</p>}
      {services.error !== null && (
        <p role="alert" className={booking.error}>
          Could not load services: {services.error.message}
        </p>
      )}
      {services.data !== undefined && (
        <RadioCards
          name="service"
          legend="1. Choose a service"
          options={services.data.map((candidate) => ({
            id: candidate.id,
            title: candidate.name,
            details: [
              formatDuration(candidate.durationMinutes),
              formatPrice(candidate.pricePence),
            ],
          }))}
          selectedId={service === null ? null : service.id}
          onSelect={chooseService}
        />
      )}
      {services.data !== undefined &&
        searchParams.has('serviceId') &&
        service === null && (
          <p role="alert" className={booking.error}>
            This service is not available. Please choose one from the list.
          </p>
        )}

      {service !== null && doctors.isPending && (
        <p role="status">Loading doctors…</p>
      )}
      {service !== null && doctors.error !== null && (
        <p role="alert" className={booking.error}>
          Could not load doctors: {doctors.error.message}
        </p>
      )}
      {service !== null && doctors.data?.length === 0 && (
        <p className={booking.note}>No doctor provides this service yet.</p>
      )}
      {service !== null &&
        doctors.data !== undefined &&
        doctors.data.length > 0 && (
          <RadioCards
            name="doctor"
            legend="2. Choose a doctor"
            options={doctors.data.map((candidate) => ({
              id: candidate.id,
              title: candidate.name,
              details: [candidate.specialty],
            }))}
            selectedId={doctor === null ? null : doctor.id}
            onSelect={chooseDoctor}
          />
        )}

      {doctor !== null && (
        <section aria-labelledby="day-title" className={booking.step}>
          <h2 id="day-title" className={booking.legend}>
            3. Choose a day
          </h2>
          <p className={booking.note}>Choosing a day comes in the next step.</p>
        </section>
      )}
    </>
  );
}
