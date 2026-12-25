#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/242764c002665106a6ac301e26d71f006bf8be648a676a93afcf4ca05aa811ab/contract';
import endContract from '../../snapshots/242764c002665106a6ac301e26d71f006bf8be648a676a93afcf4ca05aa811ab/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/42cf57ae5233ac25d0b9a69bbbd99a83a8a5105006f568ef3b56345ea10cc65c/contract';
import startContract from '../../snapshots/42cf57ae5233ac25d0b9a69bbbd99a83a8a5105006f568ef3b56345ea10cc65c/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  rawSql,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'appointments',
        columns: [
          col('client_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('doctor_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('ends_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('service_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('starts_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('booked'),
            codecRef: { codecId: 'pg/text@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('appointments_start_before_end_3fd1ae5c', sql`starts_at < ends_at`),
          checkExpression(
            'appointments_status_check_49d9205e',
            sql`"status" IN ('booked', 'cancelled')`,
          ),
        ],
      }),
      this.createIndex({
        schema: 'public',
        table: 'appointments',
        index: 'appointments_client_id_idx_1bb5a570',
        columns: ['client_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'appointments',
        index: 'appointments_doctor_id_idx_273f20d1',
        columns: ['doctor_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'appointments',
        index: 'appointments_service_id_idx_cd05e196',
        columns: ['service_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'appointments',
        foreignKey: {
          name: 'appointments_client_id_fkey',
          columns: ['client_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'appointments',
        foreignKey: {
          name: 'appointments_doctor_id_fkey',
          columns: ['doctor_id'],
          references: { schema: 'public', table: 'doctors', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'appointments',
        foreignKey: {
          name: 'appointments_service_id_fkey',
          columns: ['service_id'],
          references: { schema: 'public', table: 'services', columns: ['id'] },
        },
      }),
      rawSql({
        id: 'extension.btree_gist',
        label: 'Create the btree_gist extension',
        operationClass: 'additive',
        target: { id: 'postgres' },
        precheck: [],
        execute: [
          {
            description: 'create btree_gist',
            sql: 'CREATE EXTENSION IF NOT EXISTS btree_gist',
          },
        ],
        postcheck: [
          {
            description: 'btree_gist is installed',
            sql: `SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'btree_gist') AS "result"`,
          },
        ],
      }),
      rawSql({
        id: 'constraint.appointments_no_overlap',
        label: 'Forbid overlapping booked appointments for one doctor',
        operationClass: 'additive',
        target: { id: 'postgres' },
        precheck: [
          {
            description: 'appointments exists',
            sql: `SELECT to_regclass('public.appointments') IS NOT NULL AS "result"`,
          },
        ],
        execute: [
          {
            description: 'add the exclusion constraint',
            sql: `ALTER TABLE public.appointments
  ADD CONSTRAINT appointments_no_overlap
  EXCLUDE USING gist (
    doctor_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  )
  WHERE (status = 'booked')`,
          },
        ],
        postcheck: [
          {
            description: 'appointments_no_overlap exists',
            sql: `SELECT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'appointments_no_overlap' AND contype = 'x') AS "result"`,
          },
        ],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
