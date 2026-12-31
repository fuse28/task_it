import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/**
 * One PrismaClient for the whole app. Listing PrismaService in each module's providers made
 * Nest create a separate client (and connection pool) per module: 14 pools from one process,
 * enough to exhaust a small Postgres. Global, so feature modules inject it without importing.
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
