import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ThrottlerException } from '@nestjs/throttler';
import { Prisma } from '../../../generated/prisma';

interface NormalizedError {
  status: number;
  error: string;
  /** A string, or a list of strings for validation errors (the frontend handles both). */
  message: string | string[];
  /** Optional machine-readable reason, e.g. EMAIL_NOT_VERIFIED, so the frontend can react to it. */
  code?: string;
}

const STATUS_TEXT: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  413: 'Payload Too Large',
  422: 'Unprocessable Entity',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
  504: 'Gateway Timeout',
};

const GENERIC_500 = 'Something went wrong on our side. Please try again.';

const BUSY: NormalizedError = {
  status: 503,
  error: STATUS_TEXT[503],
  message: 'The server is busy right now. Please try again in a moment.',
};
const CONFLICT: NormalizedError = {
  status: 409,
  error: STATUS_TEXT[409],
  message: 'Someone else changed this at the same time. Please try again.',
};

/** Database overload or lock conflicts, from Prisma errors that carry no usable code. */
function fromDatabaseMessage(message: string): NormalizedError | null {
  if (
    /too many clients|too many database connections|timed out fetching a new connection/i.test(
      message,
    )
  )
    return BUSY;
  if (/deadlock|40P01|could not serialize/i.test(message)) return CONFLICT;
  // Postgres can't store NUL characters in JSON (e.g. inside whiteboard data).
  if (
    /unsupported Unicode escape sequence|22P05|invalid input syntax for type json/i.test(
      message,
    )
  )
    return {
      status: 400,
      error: STATUS_TEXT[400],
      message: 'The data contains characters that cannot be saved.',
    };
  return null;
}

/**
 * LEARNING NOTE - one place that decides what a failure looks like to the client.
 * Without this, a database error becomes a bare "Internal server error" and anything else that
 * is thrown might leak internal details. With it, every error leaves the server as
 *   { statusCode, error, message, path, timestamp }
 * with a message that is safe and useful to show to a person. Real details (stack traces,
 * Prisma codes) go to the server log only.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { status, error, message, code } = this.normalize(exception);

    if (status >= 500) {
      // Unexpected failures: keep the full detail in the log, never in the response.
      this.logger.error(
        `${request.method} ${request.url} -> ${status}: ${exception instanceof Error ? exception.stack : String(exception)}`,
      );
    }

    if (response.headersSent) return;
    response.status(status).json({
      statusCode: status,
      error,
      message,
      ...(code && { code }),
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }

  private normalize(exception: unknown): NormalizedError {
    // 0) A request to an address the API doesn't have. Nest's own text ("Cannot POST /x") is
    //    meaningless to a person, so say what it means instead. The path stays in the response.
    if (
      exception instanceof NotFoundException &&
      /^Cannot [A-Z]+ \//.test(exception.message)
    ) {
      return {
        status: 404,
        error: STATUS_TEXT[404],
        message:
          "This action isn't available right now. Please refresh the page and try again.",
        code: 'ROUTE_NOT_FOUND',
      };
    }

    // 0b) Rate limits: the library's text ("ThrottlerException: Too Many Requests") is internal.
    if (exception instanceof ThrottlerException) {
      return {
        status: 429,
        error: STATUS_TEXT[429] ?? 'Too Many Requests',
        message: 'Too many requests. Please wait a moment and try again.',
      };
    }
    // 0c) Unparseable JSON: the parser's message quotes part of the body back.
    const parseFailure = exception as { type?: string; cause?: unknown };
    if (
      parseFailure?.type === 'entity.parse.failed' ||
      (exception instanceof HttpException &&
        exception.getStatus() === 400 &&
        (parseFailure.cause instanceof SyntaxError ||
          /is not valid JSON|in JSON at position|Unexpected (token|end of JSON)/.test(
            exception.message,
          )))
    ) {
      return {
        status: 400,
        error: STATUS_TEXT[400],
        message: 'The request body is not valid JSON.',
      };
    }

    // 1) Errors we threw on purpose (NotFoundException, validation, ...): keep as they are.
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const message =
        typeof body === 'string'
          ? body
          : ((body as { message?: string | string[] }).message ??
            exception.message);
      const error =
        typeof body === 'object' && (body as { error?: string }).error
          ? (body as { error: string }).error
          : (STATUS_TEXT[status] ?? 'Error');
      const code =
        typeof body === 'object' ? (body as { code?: string }).code : undefined;
      return { status, error, message, code };
    }

    // 2) Database errors: translate the Prisma code into something meaningful.
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      return (
        fromDatabaseMessage(exception.message) ?? this.fromPrisma(exception)
      );
    }
    if (
      exception instanceof Prisma.PrismaClientUnknownRequestError ||
      exception instanceof Prisma.PrismaClientInitializationError
    ) {
      const mapped = fromDatabaseMessage(exception.message);
      if (mapped) return mapped;
    }
    if (exception instanceof Prisma.PrismaClientValidationError) {
      return {
        status: 400,
        error: STATUS_TEXT[400],
        message: 'The data sent is not valid.',
      };
    }

    // 3) Errors raised by Express itself (bad JSON, body too large, ...) carry a status.
    const maybe = exception as {
      status?: number;
      statusCode?: number;
      type?: string;
    };
    const status = maybe?.status ?? maybe?.statusCode;
    if (maybe?.type === 'entity.too.large' || status === 413) {
      return {
        status: 413,
        error: STATUS_TEXT[413],
        message:
          'That is too much data to save at once. Try something smaller.',
      };
    }
    if (maybe?.type === 'entity.parse.failed') {
      return {
        status: 400,
        error: STATUS_TEXT[400],
        message: 'The request body is not valid JSON.',
      };
    }
    if (typeof status === 'number' && status >= 400 && status < 500) {
      return {
        status,
        error: STATUS_TEXT[status] ?? 'Error',
        message: 'The request could not be processed.',
      };
    }

    // 4) Anything else is a bug or an outage: generic message, details only in the log.
    return { status: 500, error: STATUS_TEXT[500], message: GENERIC_500 };
  }

  private fromPrisma(e: Prisma.PrismaClientKnownRequestError): NormalizedError {
    switch (e.code) {
      case 'P2002': {
        // Unique constraint. meta.target lists the field(s), e.g. ["name"] or ["email"].
        const target = (e.meta?.target as string[] | string | undefined) ?? [];
        const fields = (Array.isArray(target) ? target : [target])
          .filter((f) => typeof f === 'string')
          .map((f) =>
            f.replace(/^.*_(?=[a-z]+_key$)/i, '').replace(/_key$/, ''),
          )
          .join(', ');
        return {
          status: 409,
          error: STATUS_TEXT[409],
          message: fields
            ? `That ${fields} is already in use.`
            : 'That already exists.',
        };
      }
      case 'P2025': // record to update/delete not found
        return {
          status: 404,
          error: STATUS_TEXT[404],
          message: 'That item no longer exists.',
        };
      case 'P2003': // foreign key violation
        return {
          status: 409,
          error: STATUS_TEXT[409],
          message:
            'That action conflicts with related data. Refresh and try again.',
        };
      case 'P2000': // value too long for the column
        return {
          status: 400,
          error: STATUS_TEXT[400],
          message: 'One of the values is too long.',
        };
      case 'P2034': // transaction write conflict / deadlock
        return CONFLICT;
      case 'P2028': // could not start a transaction in time (pool busy)
      case 'P2024': // timed out waiting for a connection from the pool
      case 'P2037': // too many database connections
        return BUSY;
      default:
        // Unknown database error: log it (status 500 path does), show nothing internal.
        this.logger.error(`Unhandled Prisma error ${e.code}: ${e.message}`);
        return {
          status: HttpStatus.INTERNAL_SERVER_ERROR,
          error: STATUS_TEXT[500],
          message: GENERIC_500,
        };
    }
  }
}
