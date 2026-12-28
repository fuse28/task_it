import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { BaseCallbackHandler } from '@langchain/core/callbacks/base';
import type { LLMResult } from '@langchain/core/outputs';
import { PrismaService } from '../prisma/prisma.service';

/**
 * LEARNING NOTE - callbacks.
 * LangChain lets you attach a "callback handler" to any run. It is notified as things happen
 * (a model call ended, a tool started, ...) without the graph or nodes knowing about it. We use
 * one to add up the REAL token counts the API reports for every model call in a request,
 * including calls made deep inside the graph.
 */
export class UsageTracker extends BaseCallbackHandler {
  name = 'usage_tracker';
  inputTokens = 0;
  outputTokens = 0;
  calls = 0;

  handleLLMEnd(output: LLMResult) {
    for (const generations of output.generations) {
      for (const generation of generations) {
        const usage = (
          generation as {
            message?: {
              usage_metadata?: {
                input_tokens?: number;
                output_tokens?: number;
              };
            };
          }
        ).message?.usage_metadata;
        if (usage) {
          this.inputTokens += usage.input_tokens ?? 0;
          this.outputTokens += usage.output_tokens ?? 0;
        }
        this.calls += 1;
      }
    }
  }
}

/** Default budget per user per UTC day (input + output tokens). Override with AI_DAILY_TOKEN_LIMIT. */
const DEFAULT_DAILY_LIMIT = 200_000;
/**
 * Ceiling for ALL users together per UTC day. One API key pays for everyone, so this bounds the
 * worst case no matter how many accounts exist. Override with AI_GLOBAL_DAILY_TOKEN_LIMIT.
 */
const DEFAULT_GLOBAL_DAILY_LIMIT = 2_000_000;

@Injectable()
export class UsageService {
  private readonly logger = new Logger(UsageService.name);

  constructor(private prisma: PrismaService) {}

  get dailyLimit() {
    return Number(process.env.AI_DAILY_TOKEN_LIMIT) || DEFAULT_DAILY_LIMIT;
  }

  get globalDailyLimit() {
    return (
      Number(process.env.AI_GLOBAL_DAILY_TOKEN_LIMIT) ||
      DEFAULT_GLOBAL_DAILY_LIMIT
    );
  }

  /** Kill switch: set AI_ENABLED=false and restart to turn every AI feature off immediately. */
  get enabled() {
    return (process.env.AI_ENABLED ?? 'true').toLowerCase() !== 'false';
  }

  private today() {
    return new Date().toISOString().slice(0, 10);
  }

  /** Call BEFORE doing any model work. Throws 429 once the user has used up today's budget. */
  async assertWithinBudget(userId: number) {
    if (!this.enabled) {
      throw new HttpException(
        'The AI assistant is temporarily unavailable.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    const total = await this.prisma.aiUsage.aggregate({
      where: { day: this.today() },
      _sum: { inputTokens: true, outputTokens: true },
    });
    const usedByEveryone =
      (total._sum.inputTokens ?? 0) + (total._sum.outputTokens ?? 0);
    if (usedByEveryone >= this.globalDailyLimit) {
      this.logger.warn(
        `Global AI budget reached (${usedByEveryone} tokens today).`,
      );
      throw new HttpException(
        'The AI assistant has reached its daily capacity. Please try again tomorrow.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    const row = await this.prisma.aiUsage.findUnique({
      where: { userId_day: { userId, day: this.today() } },
    });
    const used = (row?.inputTokens ?? 0) + (row?.outputTokens ?? 0);
    if (used >= this.dailyLimit) {
      throw new HttpException(
        'You have reached your daily AI limit. It resets at midnight UTC.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /** Call AFTER the work, with what the API actually reported. Never throws into the caller. */
  async record(userId: number, tracker: UsageTracker) {
    if (tracker.calls === 0) return;
    try {
      await this.prisma.aiUsage.upsert({
        where: { userId_day: { userId, day: this.today() } },
        create: {
          userId,
          day: this.today(),
          inputTokens: tracker.inputTokens,
          outputTokens: tracker.outputTokens,
          requests: 1,
        },
        update: {
          inputTokens: { increment: tracker.inputTokens },
          outputTokens: { increment: tracker.outputTokens },
          requests: { increment: 1 },
        },
      });
    } catch (error) {
      this.logger.warn(
        `Could not record AI usage: ${(error as Error).message}`,
      );
    }
  }
}
