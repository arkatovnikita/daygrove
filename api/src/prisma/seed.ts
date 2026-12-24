import { hash } from 'argon2';
import { db } from './db.js';

const services = [
  { name: 'Consultation', durationMinutes: 30 },
  { name: 'Teeth cleaning', durationMinutes: 60 },
  { name: 'Filling', durationMinutes: 90 },
];

const staff = [
  {
    email: 'admin@daygrove.test',
    name: 'Clinic Admin',
    role: 'admin',
    passwordVariable: 'SEED_ADMIN_PASSWORD',
  },
  {
    email: 'doctor@daygrove.test',
    name: 'Dr. Olivia Brown',
    role: 'doctor',
    passwordVariable: 'SEED_DOCTOR_PASSWORD',
  },
] as const;

function readPassword(variableName: string): string {
  const password = process.env[variableName];
  if (!password) {
    throw new Error(`${variableName} is not set`);
  }
  return password;
}

for (const service of services) {
  const existingService = await db.orm.public.Service.first({
    name: service.name,
  });

  if (existingService === null) {
    await db.orm.public.Service.create(service);
  }
}

for (const member of staff) {
  const existingUser = await db.orm.public.User.first({ email: member.email });

  if (existingUser === null) {
    await db.orm.public.User.create({
      email: member.email,
      name: member.name,
      role: member.role,
      passwordHash: await hash(readPassword(member.passwordVariable)),
    });
  }
}

await db.close();
