#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/8372232a9badd4cdeed4f62a7ec5fe61ef85f9853db19aeae45b406f170330c3/contract';
import endContract from '../../snapshots/8372232a9badd4cdeed4f62a7ec5fe61ef85f9853db19aeae45b406f170330c3/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/be8e53d3835fe3c63ec948b2302f0e7aa5f6d803a2351dca958e1868ecdd6d78/contract';
import startContract from '../../snapshots/be8e53d3835fe3c63ec948b2302f0e7aa5f6d803a2351dca958e1868ecdd6d78/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'doctor_services',
        columns: [
          col('doctor_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('service_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['doctor_id', 'service_id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'doctor_services',
        index: 'doctor_services_doctor_id_idx_273f20d1',
        columns: ['doctor_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'doctor_services',
        index: 'doctor_services_service_id_idx_cd05e196',
        columns: ['service_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'doctor_services',
        foreignKey: {
          name: 'doctor_services_doctor_id_fkey',
          columns: ['doctor_id'],
          references: { schema: 'public', table: 'doctors', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'doctor_services',
        foreignKey: {
          name: 'doctor_services_service_id_fkey',
          columns: ['service_id'],
          references: { schema: 'public', table: 'services', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
