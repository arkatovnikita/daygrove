import { db } from './db.js';

const services = [
  { name: 'Consultation', durationMinutes: 30 },
  { name: 'Teeth cleaning', durationMinutes: 60 },
  { name: 'Filling', durationMinutes: 90 },
];

for (const service of services) {
  const existingService = await db.orm.public.Service.first({
    name: service.name,
  });

  if (existingService === null) {
    await db.orm.public.Service.create(service);
  }
}

await db.close();
