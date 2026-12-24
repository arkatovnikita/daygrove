import { hash } from 'argon2';
import { db } from './db.js';

interface DayInterval {
  startTime: string;
  endTime: string;
}

interface SeedUser {
  email: string;
  name: string;
  role: 'admin' | 'doctor';
  passwordVariable: string;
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
  passwordVariable: 'SEED_ADMIN_PASSWORD',
};

const doctors = [
  {
    user: {
      email: 'doctor@daygrove.test',
      name: 'Dr. Olivia Brown',
      role: 'doctor',
      passwordVariable: 'SEED_DOCTOR_PASSWORD',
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
      passwordVariable: 'SEED_DOCTOR_PASSWORD',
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

function readPassword(variableName: string): string {
  const password = process.env[variableName];
  if (!password) {
    throw new Error(`${variableName} is not set`);
  }
  return password;
}

async function ensureUser(seedUser: SeedUser) {
  const existingUser = await db.orm.public.User.first({
    email: seedUser.email,
  });
  if (existingUser !== null) {
    return existingUser;
  }

  return db.orm.public.User.create({
    email: seedUser.email,
    name: seedUser.name,
    role: seedUser.role,
    passwordHash: await hash(readPassword(seedUser.passwordVariable)),
  });
}

async function ensureDoctorProfile(
  userId: number,
  specialty: string,
  bio: string,
) {
  const existingDoctor = await db.orm.public.Doctor.first({ userId });
  if (existingDoctor !== null) {
    return existingDoctor;
  }

  return db.orm.public.Doctor.create({ userId, specialty, bio });
}

async function replaceDoctorServices(doctorId: number, serviceNames: string[]) {
  await db.orm.public.DoctorService.where({ doctorId }).deleteAll();

  for (const serviceName of serviceNames) {
    const service = await db.orm.public.Service.firstOrThrow({
      name: serviceName,
    });
    await db.orm.public.DoctorService.create({
      doctorId,
      serviceId: service.id,
    });
  }
}

async function replaceWorkingHours(
  doctorId: number,
  workingDays: number[],
  dayIntervals: DayInterval[],
) {
  await db.orm.public.WorkingHours.where({ doctorId }).deleteAll();

  for (const weekday of workingDays) {
    for (const dayInterval of dayIntervals) {
      await db.orm.public.WorkingHours.create({
        doctorId,
        weekday,
        startTime: dayInterval.startTime,
        endTime: dayInterval.endTime,
      });
    }
  }
}

for (const service of services) {
  const existingService = await db.orm.public.Service.first({
    name: service.name,
  });

  if (existingService === null) {
    await db.orm.public.Service.create(service);
  } else {
    await db.orm.public.Service.where({ id: existingService.id }).updateFirst({
      durationMinutes: service.durationMinutes,
      pricePence: service.pricePence,
    });
  }
}

await ensureUser(admin);

for (const seedDoctor of doctors) {
  const user = await ensureUser(seedDoctor.user);
  const doctor = await ensureDoctorProfile(
    user.id,
    seedDoctor.specialty,
    seedDoctor.bio,
  );

  await replaceDoctorServices(doctor.id, seedDoctor.serviceNames);
  await replaceWorkingHours(
    doctor.id,
    seedDoctor.workingDays,
    seedDoctor.dayIntervals,
  );
}

await db.close();
