import { useSearchParams } from 'react-router';
import styles from '../pages/pages.module.css';
import { formatDuration, formatPrice } from '../services/format.ts';
import { useServices } from '../services/use-services.ts';
import booking from './booking.module.css';
import {
  addDays,
  BOOKING_HORIZON_DAYS,
  daysBetween,
  formatLongDay,
  isCalendarDate,
  todayInClinic,
} from './clinic-date.ts';
import { BookingAction } from './BookingAction.tsx';
import { DayPicker } from './DayPicker.tsx';
import { RadioCards } from './RadioCards.tsx';
import { readId } from './read-id.ts';
import { useAvailability } from './use-availability.ts';
import { useBookAppointment } from './use-book-appointment.ts';
import { useDoctors } from './use-doctors.ts';
import { visitSummary } from './visit-summary.ts';

function readBookableDate(value: string | null, today: string): string | null {
  if (value === null || !isCalendarDate(value)) {
    return null;
  }
  const offset = daysBetween(today, value);
  return offset >= 0 && offset <= BOOKING_HORIZON_DAYS ? value : null;
}

export function BookingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const today = todayInClinic();
  const services = useServices();

  const serviceId = readId(searchParams.get('serviceId'));
  const chosenService =
    services.data?.find((candidate) => candidate.id === serviceId) ?? null;
  const service = chosenService?.available === true ? chosenService : null;
  const doctors = useDoctors(service === null ? null : service.id);

  const doctorId = readId(searchParams.get('doctorId'));
  const doctor =
    doctors.data?.find((candidate) => candidate.id === doctorId) ?? null;

  const date = readBookableDate(searchParams.get('date'), today);
  const availability = useAvailability(
    service !== null && doctor !== null && date !== null
      ? { doctorId: doctor.id, serviceId: service.id, date }
      : null,
  );

  const startsAt = searchParams.get('startsAt');
  const slot =
    availability.data?.slots.find(
      (candidate) => candidate.startsAt === startsAt,
    ) ?? null;

  const book = useBookAppointment();
  const bookingError =
    book.error !== null &&
    book.variables.serviceId === serviceId &&
    book.variables.doctorId === doctorId &&
    book.variables.startsAt === startsAt
      ? book.error
      : null;

  function confirm() {
    if (service !== null && doctor !== null && slot !== null) {
      book.mutate({
        serviceId: service.id,
        doctorId: doctor.id,
        startsAt: slot.startsAt,
      });
    }
  }

  function chooseService(id: number) {
    setSearchParams({ serviceId: String(id) });
  }

  function chooseDoctor(id: number) {
    if (service !== null) {
      setSearchParams({ serviceId: String(service.id), doctorId: String(id) });
    }
  }

  function chooseDay(day: string) {
    if (service !== null && doctor !== null) {
      setSearchParams({
        serviceId: String(service.id),
        doctorId: String(doctor.id),
        date: day,
      });
    }
  }

  function chooseTime(time: string) {
    if (service !== null && doctor !== null && date !== null) {
      setSearchParams({
        serviceId: String(service.id),
        doctorId: String(doctor.id),
        date,
        startsAt: time,
      });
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
              ...(candidate.available ? [] : ['Not available yet']),
            ],
            disabled: !candidate.available,
          }))}
          selectedId={service === null ? null : service.id}
          onSelect={chooseService}
        />
      )}
      {chosenService !== null && service === null && (
        <p role="alert" className={booking.error}>
          {chosenService.name} is not available yet. Please choose another
          service.
        </p>
      )}
      {services.data !== undefined &&
        searchParams.has('serviceId') &&
        chosenService === null && (
          <p role="alert" className={booking.error}>
            This service is not in the list. Please choose one above.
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
        <DayPicker today={today} selectedDate={date} onSelect={chooseDay} />
      )}
      {doctor !== null && searchParams.has('date') && date === null && (
        <p role="alert" className={booking.error}>
          This day cannot be booked. Please choose a day from{' '}
          {formatLongDay(today)} to{' '}
          {formatLongDay(addDays(today, BOOKING_HORIZON_DAYS))}.
        </p>
      )}

      {date !== null && availability.isPending && (
        <p role="status">Loading free time…</p>
      )}
      {date !== null && availability.error !== null && (
        <p role="alert" className={booking.error}>
          Could not load free time: {availability.error.message}
        </p>
      )}
      {date !== null && availability.data?.slots.length === 0 && (
        <p className={booking.note}>
          No free time on {formatLongDay(date)}. Please try another day.
        </p>
      )}
      {date !== null &&
        availability.data !== undefined &&
        availability.data.slots.length > 0 && (
          <RadioCards
            name="time"
            legend="4. Choose a time"
            options={availability.data.slots.map((candidate) => ({
              id: candidate.startsAt,
              title: candidate.time,
            }))}
            selectedId={slot === null ? null : slot.startsAt}
            onSelect={chooseTime}
            compact
            header={
              <p className={booking.timeZone}>
                {formatLongDay(date)}, London time
              </p>
            }
          />
        )}

      {service !== null &&
        doctor !== null &&
        date !== null &&
        slot !== null && (
          <section aria-labelledby="confirm-title" className={booking.step}>
            <h2 id="confirm-title" className={booking.legend}>
              5. Confirm your visit
            </h2>
            <p className={booking.summary}>
              {visitSummary({
                serviceName: service.name,
                doctorName: doctor.name,
                date,
                time: slot.time,
              })}
            </p>
            <BookingAction isBooking={book.isPending} onConfirm={confirm} />
          </section>
        )}
      {bookingError !== null && (
        <p role="alert" className={booking.error}>
          {bookingError.message}
        </p>
      )}
    </>
  );
}
