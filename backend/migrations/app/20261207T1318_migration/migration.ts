#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/1b8d0011ec100422b481e164ec57f053aac0daf24750b40e87f4367384dfafb6/contract';
import startContract from '../../snapshots/1b8d0011ec100422b481e164ec57f053aac0daf24750b40e87f4367384dfafb6/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/bcf2c52328f6e8c0905afd2d9f2099cc4f0c16aa9ac1e41a777b8710b45ff7f8/contract';
import endContract from '../../snapshots/bcf2c52328f6e8c0905afd2d9f2099cc4f0c16aa9ac1e41a777b8710b45ff7f8/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'StudySession',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('deckId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('durationSeconds', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('itemsCount', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('scorePercent', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'User',
        column: col('bio', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'StudySession',
        index: 'StudySession_deckId_idx_10905b14',
        columns: ['deckId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'StudySession',
        index: 'StudySession_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'StudySession',
        foreignKey: {
          name: 'StudySession_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'StudySession',
        foreignKey: {
          name: 'StudySession_deckId_fkey',
          columns: ['deckId'],
          references: { schema: 'public', table: 'Deck', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
