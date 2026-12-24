#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/7c0c1417aec6d6bc9d4b1b2ce29eed0129dc78ed1b534a4af4054280b43de934/contract';
import startContract from '../../snapshots/7c0c1417aec6d6bc9d4b1b2ce29eed0129dc78ed1b534a4af4054280b43de934/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/be8e53d3835fe3c63ec948b2302f0e7aa5f6d803a2351dca958e1868ecdd6d78/contract';
import endContract from '../../snapshots/be8e53d3835fe3c63ec948b2302f0e7aa5f6d803a2351dca958e1868ecdd6d78/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'doctors',
        columns: [
          col('bio', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('specialty', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('user_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'doctors',
        constraint: 'doctors_user_id_key',
        columns: ['user_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'doctors',
        foreignKey: {
          name: 'doctors_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
