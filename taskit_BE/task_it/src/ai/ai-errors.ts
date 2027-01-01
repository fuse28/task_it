import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  HttpException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';

/**
 * Turns whatever went wrong during an AI request into an HTTP error with a message that is safe
 * and useful to show. Raw provider errors can mention keys, billing or internals, so they are
 * only logged by the caller and never forwarded.
 *
 * Errors we already threw on purpose (budget exceeded, "AI not configured") pass through as-is.
 */
export function toAiException(error: unknown): HttpException {
  if (error instanceof HttpException) return error;

  const e = error as {
    status?: number;
    statusCode?: number;
    name?: string;
    message?: string;
    code?: string;
  };
  const text = `${e?.name ?? ''} ${e?.message ?? ''}`.toLowerCase();

  const status = e?.status ?? e?.statusCode;

  // Our own database (conversation history) is overloaded or unreachable. Checked before the
  // timeout rule, because a pool's "timeout exceeded when trying to connect" is not the AI.
  if (
    text.includes('too many clients') ||
    text.includes('remaining connection slots') ||
    text.includes('when trying to connect') ||
    e?.code === 'ECONNREFUSED' ||
    e?.code === '53300' ||
    e?.code === '57P03'
  ) {
    return new ServiceUnavailableException(
      'The server is busy right now. Please try again in a moment.',
    );
  }

  // LangGraph stopped a run that kept looping between tools.
  if (e?.name === 'GraphRecursionError' || text.includes('recursion limit')) {
    return new UnprocessableEntityException(
      'That request took too many steps. Try asking for something simpler.',
    );
  }
  // Provider rate limit or overload. Checked before billing: Gemini's quota errors also mention
  // "plan and billing details", but on the free tier they usually just mean "too many right now".
  const rateLimited =
    status === 429 ||
    status === 529 ||
    text.includes('overloaded') ||
    text.includes('rate limit') ||
    text.includes('quota');
  if (rateLimited && text.includes('per day')) {
    return new ServiceUnavailableException(
      "The AI has reached today's usage limit. Please try again tomorrow.",
    );
  }
  if (rateLimited) {
    return new ServiceUnavailableException(
      'The AI service is busy right now. Please try again in a minute.',
    );
  }
  // Provider billing / credit problems are an operator issue, not the user's.
  if (text.includes('credit balance') || text.includes('billing')) {
    return new ServiceUnavailableException(
      'AI is temporarily unavailable. Please try again later.',
    );
  }
  // Wrong or revoked key.
  if (
    status === 401 ||
    status === 403 ||
    text.includes('authentication') ||
    text.includes('api key')
  ) {
    return new ServiceUnavailableException(
      'AI is not set up correctly. Please contact an administrator.',
    );
  }
  // The conversation or request is too large for the model.
  if (
    status === 413 ||
    text.includes('prompt is too long') ||
    text.includes('context')
  ) {
    return new BadRequestException(
      'This conversation has become too long. Start a new chat and try again.',
    );
  }
  if (
    text.includes('timeout') ||
    text.includes('timed out') ||
    e?.code === 'ETIMEDOUT' ||
    e?.name === 'AbortError'
  ) {
    return new GatewayTimeoutException(
      'The AI took too long to respond. Please try again.',
    );
  }
  return new BadGatewayException('The AI request failed. Please try again.');
}
