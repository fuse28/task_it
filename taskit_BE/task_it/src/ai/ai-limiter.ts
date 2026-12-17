import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Per-user request limiter (sliding window), kept in the DATABASE so every server instance and
 * every restart sees the same counts. (An in-memory Map would reset on each serverless cold start.)
 */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_CALLS = 30;

@Injectable()
export class AiLimiter {
  constructor(private prisma: PrismaService) {}

  async consume(userId: number) {
    const since = new Date(Date.now() - WINDOW_MS);
    const recent = await this.prisma.aiRequestLog.count({
      where: { userId, createdAt: { gte: since } },
    });
    if (recent >= MAX_CALLS) {
      throw new HttpException(
        'Too many AI requests. Please wait a few minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    await this.prisma.aiRequestLog.create({ data: { userId } });
    // Housekeeping: drop rows older than the window (cheap, indexed, and keeps the table small).
    if (Math.random() < 0.05) {
      await this.prisma.aiRequestLog
        .deleteMany({ where: { createdAt: { lt: since } } })
        .catch(() => undefined);
    }
  }
}
