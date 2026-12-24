#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/084538f4a58b9cc10645b6a5893989833a99f01cedee919b1b4efc4992de18ac/contract';
import startContract from '../../snapshots/084538f4a58b9cc10645b6a5893989833a99f01cedee919b1b4efc4992de18ac/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/42cf57ae5233ac25d0b9a69bbbd99a83a8a5105006f568ef3b56345ea10cc65c/contract';
import endContract from '../../snapshots/42cf57ae5233ac25d0b9a69bbbd99a83a8a5105006f568ef3b56345ea10cc65c/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'days_off',
        columns: [
          col('date', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('doctor_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'days_off',
        constraint: 'days_off_doctor_id_date_key',
        columns: ['doctor_id', 'date'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'days_off',
        index: 'days_off_doctor_id_idx_273f20d1',
        columns: ['doctor_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'days_off',
        foreignKey: {
          name: 'days_off_doctor_id_fkey',
          columns: ['doctor_id'],
          references: { schema: 'public', table: 'doctors', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
