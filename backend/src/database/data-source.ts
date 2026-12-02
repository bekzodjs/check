import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from './typeorm.config';

/** Used by the TypeORM CLI (migration:generate / migration:run). */
export default new DataSource(buildDataSourceOptions());
