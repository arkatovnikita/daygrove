#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/332ffff01cb3aee88d2a62e147155d289e0ea288714699316bf382c83f0870a4/contract';
import startContract from '../../snapshots/332ffff01cb3aee88d2a62e147155d289e0ea288714699316bf382c83f0870a4/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/7c0c1417aec6d6bc9d4b1b2ce29eed0129dc78ed1b534a4af4054280b43de934/contract';
import endContract from '../../snapshots/7c0c1417aec6d6bc9d4b1b2ce29eed0129dc78ed1b534a4af4054280b43de934/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'services',
        column: 'price_pence',
        type: 'int4',
        temporaryDefault: sql`0`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'services',
        constraint: 'services_price_not_negative_c49a67fe',
        expression: sql`price_pence >= 0`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
