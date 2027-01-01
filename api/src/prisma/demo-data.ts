import { randomBytes } from 'node:crypto';
import { hash } from 'argon2';
import { Temporal } from 'temporal-polyfill';
import { CLINIC_TIME_ZONE, weekdayOf } from '../availability/slots.js';
import type { db } from './db.js';

type Database = typeof db;
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
type Orm = Transaction['orm'];
type PasswordHashes = Map<string, string>;

interface DayInterval {
  startTime: string;
  endTime: string;
}

interface SeedUser {
  email: string;
  name: string;
  role: 'admin' | 'doctor' | 'client';
  password: string | null;
}

const MONDAY_TO_FRIDAY = [1, 2, 3, 4, 5];
const WEDNESDAY_TO_SUNDAY = [3, 4, 5, 6, 7];

const services = [
  { name: 'Consultation', durationMinutes: 30, pricePence: 4000 },
  { name: 'Teeth cleaning', durationMinutes: 60, pricePence: 6500 },
  { name: 'Filling', durationMinutes: 90, pricePence: 12000 },
  { name: 'Teeth whitening', durationMinutes: 45, pricePence: 15000 },
];

const admin: SeedUser = {
  email: 'admin@daygrove.test',
  name: 'Clinic Admin',
  role: 'admin',
  password: 'demo-admin-password',
};

const demoClient: SeedUser = {
  email: 'client@daygrove.test',
  name: 'Demo Client',
  role: 'client',
  password: 'demo-client-password',
};

const doctors = [
  {
    user: {
      email: 'doctor@daygrove.test',
      name: 'Dr. Olivia Brown',
      role: 'doctor',
      password: 'demo-doctor-password',
    } satisfies SeedUser,
    specialty: 'General dentist',
    bio: 'Gentle care for the whole family.',
    serviceNames: ['Consultation', 'Teeth cleaning', 'Filling'],
    workingDays: MONDAY_TO_FRIDAY,
    dayIntervals: [
      { startTime: '09:00', endTime: '13:00' },
      { startTime: '14:00', endTime: '18:00' },
    ],
  },
  {
    user: {
      email: 'james.wilson@daygrove.test',
      name: 'Dr. James Wilson',
      role: 'doctor',
      password: 'demo-doctor-password',
    } satisfies SeedUser,
    specialty: 'Orthodontist',
    bio: 'Straight smiles without the stress.',
    serviceNames: ['Consultation', 'Teeth whitening'],
    workingDays: WEDNESDAY_TO_SUNDAY,
    dayIntervals: [
      { startTime: '10:00', endTime: '14:00' },
      { startTime: '15:00', endTime: '19:00' },
    ],
  },
];

async function ensureUser(
  orm: Orm,
  seedUser: SeedUser,
  passwordHashes: PasswordHashes,
) {
  const passwordHash = hashOf(passwordHashes, seedUser.email);
  const existingUser = await orm.public.User.first({
    email: seedUser.email,
  });
  if (existingUser !== null) {
    await orm.public.User.where({ id: existingUser.id }).updateFirst({
      name: seedUser.name,
      passwordHash,
    });
    return existingUser;
  }

  return orm.public.User.create({
    email: seedUser.email,
    name: seedUser.name,
    role: seedUser.role,
    passwordHash,
  });
}

async function ensureDoctorProfile(
  orm: Orm,
  userId: number,
  specialty: string,
  bio: string,
) {
  const existingDoctor = await orm.public.Doctor.first({ userId });
  if (existingDoctor !== null) {
    return existingDoctor;
  }

  return orm.public.Doctor.create({ userId, specialty, bio });
}

async function replaceDoctorServices(
  orm: Orm,
  doctorId: number,
  serviceNames: string[],
) {
  await orm.public.DoctorService.where({ doctorId }).deleteAll();

  for (const serviceName of serviceNames) {
    const service = await orm.public.Service.firstOrThrow({
      name: serviceName,
    });
    await orm.public.DoctorService.create({
      doctorId,
      serviceId: service.id,
    });
  }
}

async function replaceWorkingHours(
  orm: Orm,
  doctorId: number,
  workingDays: number[],
  dayIntervals: DayInterval[],
) {
  await orm.public.WorkingHours.where({ doctorId }).deleteAll();

  for (const weekday of workingDays) {
    for (const dayInterval of dayIntervals) {
      await orm.public.WorkingHours.create({
        doctorId,
        weekday,
        startTime: dayInterval.startTime,
        endTime: dayInterval.endTime,
      });
    }
  }
}

const visitors: SeedUser[] = [
  {
    email: 'amelia.clarke@daygrove.test',
    name: 'Amelia Clarke',
    role: 'client',
    password: null,
  },
  {
    email: 'noah.patel@daygrove.test',
    name: 'Noah Patel',
    role: 'client',
    password: null,
  },
];

const OLIVIA = 'doctor@daygrove.test';
const JAMES = 'james.wilson@daygrove.test';

const demoVisits = [
  {
    doctorEmail: OLIVIA,
    clientEmail: demoClient.email,
    serviceName: 'Consultation',
    workingDay: 1,
    time: '09:30',
  },
  {
    doctorEmail: OLIVIA,
    clientEmail: 'amelia.clarke@daygrove.test',
    serviceName: 'Teeth cleaning',
    workingDay: 1,
    time: '11:00',
  },
  {
    doctorEmail: OLIVIA,
    clientEmail: 'noah.patel@daygrove.test',
    serviceName: 'Filling',
    workingDay: 2,
    time: '14:00',
  },
  {
    doctorEmail: JAMES,
    clientEmail: 'noah.patel@daygrove.test',
    serviceName: 'Teeth whitening',
    workingDay: 1,
    time: '10:30',
  },
  {
    doctorEmail: JAMES,
    clientEmail: demoClient.email,
    serviceName: 'Consultation',
    workingDay: 2,
    time: '16:00',
  },
];

const allUsers = [
  admin,
  demoClient,
  ...doctors.map((doctor) => doctor.user),
  ...visitors,
];

function hashOf(passwordHashes: PasswordHashes, email: string): string {
  const passwordHash = passwordHashes.get(email);
  if (passwordHash === undefined) {
    throw new Error(`No password hash for ${email}`);
  }
  return passwordHash;
}

export async function hashDemoPasswords(): Promise<PasswordHashes> {
  const passwordHashes: PasswordHashes = new Map();
  for (const user of allUsers) {
    const password = user.password ?? randomBytes(32).toString('hex');
    passwordHashes.set(user.email, await hash(password));
  }
  return passwordHashes;
}

export async function seedDemoDirectory(
  orm: Orm,
  passwordHashes: PasswordHashes,
): Promise<void> {
  for (const service of services) {
    const existingService = await orm.public.Service.first({
      name: service.name,
    });

    if (existingService === null) {
      await orm.public.Service.create(service);
    } else {
      await orm.public.Service.where({ id: existingService.id }).updateFirst({
        durationMinutes: service.durationMinutes,
        pricePence: service.pricePence,
      });
    }
  }

  await ensureUser(orm, admin, passwordHashes);
  await ensureUser(orm, demoClient, passwordHashes);

  for (const seedDoctor of doctors) {
    const user = await ensureUser(orm, seedDoctor.user, passwordHashes);
    const doctor = await ensureDoctorProfile(
      orm,
      user.id,
      seedDoctor.specialty,
      seedDoctor.bio,
    );

    await replaceDoctorServices(orm, doctor.id, seedDoctor.serviceNames);
    await replaceWorkingHours(
      orm,
      doctor.id,
      seedDoctor.workingDays,
      seedDoctor.dayIntervals,
    );
  }
}

export function nthWorkingDay(
  today: Temporal.PlainDate,
  workingDays: number[],
  n: number,
): Temporal.PlainDate {
  let date = today;
  let found = 0;
  while (found < n) {
    date = date.add({ days: 1 });
    if (workingDays.includes(weekdayOf(date.toString()))) {
      found += 1;
    }
  }
  return date;
}

function clinicInstant(date: Temporal.PlainDate, time: string): Date {
  const instant = date
    .toPlainDateTime(Temporal.PlainTime.from(time))
    .toZonedDateTime(CLINIC_TIME_ZONE)
    .toInstant();
  return new Date(instant.epochMilliseconds);
}

async function addDemoVisits(
  orm: Orm,
  passwordHashes: PasswordHashes,
  today: Temporal.PlainDate,
): Promise<void> {
  for (const visitor of visitors) {
    await ensureUser(orm, visitor, passwordHashes);
  }

  for (const visit of demoVisits) {
    const seedDoctor = doctors.find(
      (candidate) => candidate.user.email === visit.doctorEmail,
    );
    if (seedDoctor === undefined) {
      throw new Error(`No demo doctor ${visit.doctorEmail}`);
    }
    const doctorUser = await orm.public.User.firstOrThrow({
      email: visit.doctorEmail,
    });
    const doctor = await orm.public.Doctor.firstOrThrow({
      userId: doctorUser.id,
    });
    const client = await orm.public.User.firstOrThrow({
      email: visit.clientEmail,
    });
    const service = await orm.public.Service.firstOrThrow({
      name: visit.serviceName,
    });

    const date = nthWorkingDay(today, seedDoctor.workingDays, visit.workingDay);
    const startsAt = clinicInstant(date, visit.time);
    const endsAt = new Date(
      startsAt.getTime() + service.durationMinutes * 60 * 1000,
    );

    await orm.public.Appointment.create({
      clientId: client.id,
      doctorId: doctor.id,
      serviceId: service.id,
      startsAt,
      endsAt,
    });
  }
}

export async function resetDemoData(
  database: Database,
  today: Temporal.PlainDate,
): Promise<void> {
  const passwordHashes = await hashDemoPasswords();

  await database.transaction(async (tx) => {
    await tx.execute(
      tx.raw
        .sql`TRUNCATE appointments, days_off, working_hours, doctor_services, doctors, users, services RESTART IDENTITY CASCADE`
        .affectedCount()
        .build(),
    );
    await seedDemoDirectory(tx.orm, passwordHashes);
    await addDemoVisits(tx.orm, passwordHashes, today);
  });
}
