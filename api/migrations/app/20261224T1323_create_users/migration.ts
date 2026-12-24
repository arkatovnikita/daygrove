#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/332ffff01cb3aee88d2a62e147155d289e0ea288714699316bf382c83f0870a4/contract';
import endContract from '../../snapshots/332ffff01cb3aee88d2a62e147155d289e0ea288714699316bf382c83f0870a4/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/fd0f2f1bdbeaea6b37403e9fc441b0d11afa75e0ac360467b86f7b7039e506a6/contract';
import startContract from '../../snapshots/fd0f2f1bdbeaea6b37403e9fc441b0d11afa75e0ac360467b86f7b7039e506a6/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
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
        table: 'users',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('password_hash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('role', 'text', {
            notNull: true,
            default: lit('client'),
            codecRef: { codecId: 'pg/text@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'users_role_check_d65ee837',
            sql`"role" IN ('client', 'doctor', 'admin')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'users',
        constraint: 'users_email_key',
        columns: ['email'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
