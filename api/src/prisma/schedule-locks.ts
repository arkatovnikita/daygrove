import type { db } from './db.js';

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const DOCTOR_SCHEDULE = 1;
const CLIENT_SCHEDULE = 2;

async function lock(
  tx: Transaction,
  namespace: number,
  id: number,
): Promise<void> {
  await tx.query(
    tx.raw
      .sql`SELECT 1 AS locked FROM pg_advisory_xact_lock(${namespace}, ${id})`
      .returnsRow({ locked: 'pg/int4@1' })
      .build(),
  );
}

export function lockDoctorSchedule(
  tx: Transaction,
  doctorId: number,
): Promise<void> {
  return lock(tx, DOCTOR_SCHEDULE, doctorId);
}

export function lockClientSchedule(
  tx: Transaction,
  clientId: number,
): Promise<void> {
  return lock(tx, CLIENT_SCHEDULE, clientId);
}
