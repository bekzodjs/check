import { join } from 'path';
import { DataSourceOptions } from 'typeorm';
import { RefreshToken } from '../auth/refresh-token.entity';
import { Client } from '../clients/client.entity';
import { TaskComment } from '../comments/comment.entity';
import { Task } from '../tasks/task.entity';
import { User } from '../users/user.entity';

export const ENTITIES = [User, RefreshToken, Client, Task, TaskComment];

export function buildDataSourceOptions(): DataSourceOptions {
  const isTest = process.env.NODE_ENV === 'test';
  return {
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    username: process.env.DB_USER || process.env.POSTGRES_USER || 'crm',
    password: process.env.DB_PASSWORD || process.env.POSTGRES_PASSWORD || 'crm',
    database: process.env.DB_NAME || process.env.POSTGRES_DB || 'crm',
    entities: ENTITIES,
    migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
    synchronize: isTest,
    dropSchema: isTest,
    logging: process.env.DB_LOGGING === 'true',
  };
}
