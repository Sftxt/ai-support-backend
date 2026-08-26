import { Injectable, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool, PoolClient, QueryResultRow } from 'pg';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool: Pool | null;

  constructor(config: ConfigService) {
    const connectionString = config.get<string>('DATABASE_URL');
    this.pool = connectionString ? new Pool({ connectionString }) : null;
  }

  async query<Result extends QueryResultRow = QueryResultRow>(text: string, values?: unknown[]) {
    return this.requirePool().query<Result>(text, values);
  }

  async connect(): Promise<PoolClient> {
    return this.requirePool().connect();
  }

  async checkConnection() {
    try {
      await this.query('SELECT 1');
    } catch {
      throw new ServiceUnavailableException(
        'Database is unavailable. Start PostgreSQL with: docker compose up -d db',
      );
    }
    return { database: 'connected' };
  }

  async onModuleDestroy() {
    await this.pool?.end();
  }

  private requirePool(): Pool {
    if (!this.pool) {
      throw new ServiceUnavailableException('DATABASE_URL is not configured');
    }
    return this.pool;
  }
}