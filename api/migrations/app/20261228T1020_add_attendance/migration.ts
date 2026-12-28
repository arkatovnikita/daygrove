#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/bd278c92ca8af2ff40c1e58dd2cd3a4004f42579cf940c236153bad2ac119a91/contract';
import endContract from '../../snapshots/bd278c92ca8af2ff40c1e58dd2cd3a4004f42579cf940c236153bad2ac119a91/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/c428958148d4877e6def7c64921ea05b4a62e8cf422fce0dd18a0982c5f8ee5f/contract';
import startContract from '../../snapshots/c428958148d4877e6def7c64921ea05b4a62e8cf422fce0dd18a0982c5f8ee5f/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'appointments',
        column: col('attendance', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'appointments',
        constraint: 'appointments_attendance_check_d86b9c63',
        expression: sql`"attendance" IN ('attended', 'no_show')`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'appointments',
        constraint: 'appointments_attendance_only_booked_b3289046',
        expression: sql`attendance IS NULL OR status = 'booked'`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
