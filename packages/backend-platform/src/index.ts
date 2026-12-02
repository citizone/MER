import 'reflect-metadata';
import { DataSource } from 'typeorm';

export function createDatabase() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');
  return new DataSource({ type: 'postgres', url, synchronize: false, migrationsRun: false });
}
export const DATABASE = Symbol('MER database');
