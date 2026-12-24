#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/fd0f2f1bdbeaea6b37403e9fc441b0d11afa75e0ac360467b86f7b7039e506a6/contract';
import endContract from '../../snapshots/fd0f2f1bdbeaea6b37403e9fc441b0d11afa75e0ac360467b86f7b7039e506a6/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'services',
        columns: [
          col('duration_minutes', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'services',
        constraint: 'services_name_key',
        columns: ['name'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
