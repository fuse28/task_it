import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '../../../generated/prisma';

/** Connections Prisma may open unless DATABASE_URL already sets connection_limit. */
const DEFAULT_POOL_SIZE = 5;

/** Adds a connection cap to the URL so the app stays well inside small hosted Postgres limits. */
export function withConnectionLimit(
  url: string | undefined,
): string | undefined {
  if (!url || /[?&]connection_limit=/.test(url)) return url;
  const size = Number(process.env.DB_POOL_SIZE) || DEFAULT_POOL_SIZE;
  return `${url}${url.includes('?') ? '&' : '?'}connection_limit=${size}`;
}

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super({
      datasources: {
        db: { url: withConnectionLimit(process.env.DATABASE_URL) },
      },
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
