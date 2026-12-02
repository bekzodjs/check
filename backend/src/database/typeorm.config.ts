import { join } from 'path';
import { DataSourceOptions } from 'typeorm';
import { RefreshToken } from '../auth/refresh-token.entity';
import { Client } from '../clients/client.entity';
import { TaskComment } from '../comments/comment.entity';
import { Task } from '../tasks/task.entity';
import { User } from '../users/user.entity';

export const ENTITIES = [User, RefreshToken, Client, Task, TaskComment];

/** Single source of DB config, shared by the Nest app, the TypeORM CLI and the seed script. */
export function buildDataSourceOptions(): DataSourceOptions {
  const isTest = process.env.NODE_ENV === 'test';
  return {
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    username: process.env.DB_USER || 'crm',
    password: process.env.DB_PASSWORD || 'crm',
    database: process.env.DB_NAME || 'crm',
    entities: ENTITIES,
    migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
    // Tests build a fresh schema from entities; everywhere else schema changes go through migrations.
    synchronize: isTest,
    dropSchema: isTest,
    logging: process.env.DB_LOGGING === 'true',
  };
}
