import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

/**
 * A tiny in-memory cost guard: each user gets a fixed number of AI requests per window.
 * Good enough while learning; use Redis (shared across servers) in production.
 */
// NOTE: no constructor parameters on purpose. Nest would try to inject every parameter
// (even ones with default values) and fail to resolve them.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_CALLS = 30;

@Injectable()
export class AiLimiter {
  private readonly calls = new Map<number, number[]>();

  consume(userId: number) {
    const now = Date.now();
    const recent = (this.calls.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
    if (recent.length >= MAX_CALLS) {
      throw new HttpException(
        'Too many AI requests. Please wait a few minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    recent.push(now);
    this.calls.set(userId, recent);
  }
}
