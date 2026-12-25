#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/242764c002665106a6ac301e26d71f006bf8be648a676a93afcf4ca05aa811ab/contract';
import startContract from '../../snapshots/242764c002665106a6ac301e26d71f006bf8be648a676a93afcf4ca05aa811ab/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/c428958148d4877e6def7c64921ea05b4a62e8cf422fce0dd18a0982c5f8ee5f/contract';
import endContract from '../../snapshots/c428958148d4877e6def7c64921ea05b4a62e8cf422fce0dd18a0982c5f8ee5f/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, rawSql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createIndex({
        schema: 'public',
        table: 'appointments',
        index: 'appointments_client_id_starts_at_idx_0c9066d7',
        columns: ['client_id', 'starts_at'],
      }),
      rawSql({
        id: 'constraint.appointments_client_no_overlap',
        label: 'Forbid overlapping booked appointments for one client',
        operationClass: 'additive',
        target: { id: 'postgres' },
        precheck: [
          {
            description: 'btree_gist is installed',
            sql: `SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'btree_gist') AS "result"`,
          },
        ],
        execute: [
          {
            description: 'add the exclusion constraint',
            sql: `ALTER TABLE public.appointments
  ADD CONSTRAINT appointments_client_no_overlap
  EXCLUDE USING gist (
    client_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  )
  WHERE (status = 'booked')`,
          },
        ],
        postcheck: [
          {
            description: 'appointments_client_no_overlap exists',
            sql: `SELECT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'appointments_client_no_overlap' AND contype = 'x') AS "result"`,
          },
        ],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
