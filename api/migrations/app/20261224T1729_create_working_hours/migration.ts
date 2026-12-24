#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/084538f4a58b9cc10645b6a5893989833a99f01cedee919b1b4efc4992de18ac/contract';
import endContract from '../../snapshots/084538f4a58b9cc10645b6a5893989833a99f01cedee919b1b4efc4992de18ac/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/8372232a9badd4cdeed4f62a7ec5fe61ef85f9853db19aeae45b406f170330c3/contract';
import startContract from '../../snapshots/8372232a9badd4cdeed4f62a7ec5fe61ef85f9853db19aeae45b406f170330c3/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'working_hours',
        columns: [
          col('doctor_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('end_time', 'time(0)', {
            notNull: true,
            codecRef: { codecId: 'pg/time-string@1', typeParams: { precision: 0 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('start_time', 'time(0)', {
            notNull: true,
            codecRef: { codecId: 'pg/time-string@1', typeParams: { precision: 0 } },
          }),
          col('weekday', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('working_hours_start_before_end_2aa27908', sql`start_time < end_time`),
          checkExpression('working_hours_weekday_valid_9031dc54', sql`weekday BETWEEN 1 AND 7`),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'working_hours',
        constraint: 'working_hours_doctor_id_weekday_start_time_key',
        columns: ['doctor_id', 'weekday', 'start_time'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'working_hours',
        index: 'working_hours_doctor_id_idx_273f20d1',
        columns: ['doctor_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'working_hours',
        foreignKey: {
          name: 'working_hours_doctor_id_fkey',
          columns: ['doctor_id'],
          references: { schema: 'public', table: 'doctors', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
