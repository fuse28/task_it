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

  const e = error as { status?: number; name?: string; message?: string; code?: string };
  const text = `${e?.name ?? ''} ${e?.message ?? ''}`.toLowerCase();

  // LangGraph stopped a run that kept looping between tools.
  if (e?.name === 'GraphRecursionError' || text.includes('recursion limit')) {
    return new UnprocessableEntityException(
      'That request took too many steps. Try asking for something simpler.',
    );
  }
  // Provider billing / credit problems are an operator issue, not the user's.
  if (text.includes('credit balance') || text.includes('billing')) {
    return new ServiceUnavailableException('AI is temporarily unavailable. Please try again later.');
  }
  // Wrong or revoked key.
  if (e?.status === 401 || e?.status === 403 || text.includes('authentication')) {
    return new ServiceUnavailableException('AI is not set up correctly. Please contact an administrator.');
  }
  // Provider rate limit or overload.
  if (e?.status === 429 || e?.status === 529 || text.includes('overloaded') || text.includes('rate limit')) {
    return new ServiceUnavailableException('The AI service is busy right now. Please try again in a minute.');
  }
  // The conversation or request is too large for the model.
  if (e?.status === 413 || text.includes('prompt is too long') || text.includes('context')) {
    return new BadRequestException('This conversation has become too long. Start a new chat and try again.');
  }
  if (text.includes('timeout') || text.includes('timed out') || e?.code === 'ETIMEDOUT' || e?.name === 'AbortError') {
    return new GatewayTimeoutException('The AI took too long to respond. Please try again.');
  }
  return new BadGatewayException('The AI request failed. Please try again.');
}
