import { ServiceUnavailableException } from '@nestjs/common';
import { ChatGoogle } from '@langchain/google/node';

/** Free of charge on the Gemini API free tier. Override with GEMINI_MODEL. */
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

function apiKey() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new ServiceUnavailableException(
      'AI is not configured: add GEMINI_API_KEY to the backend .env and restart.',
    );
  }
  return key;
}

/**
 * LEARNING NOTE - the "chat model" is LangChain's wrapper around the Gemini API.
 * Everything else in LangChain (prompts, parsers, tools, agents) plugs into this object,
 * so swapping models later means changing only this file.
 *
 * Model: set GEMINI_MODEL in .env to change it (e.g. `gemini-3.8-flash`, which is stronger
 * but has tighter free limits). Keys come from https://aistudio.google.com/apikey.
 *
 * Note: on the free tier Google may use prompts and replies to improve its products, and
 * people may read them. Use a billed project before sending real client data.
 *
 * `maxTokens` is a hard cap on the reply (thinking tokens count toward it). Keep it as small
 * as the job allows: it bounds what one request can use.
 */
export function createChatModel(
  options: { maxTokens?: number } = {},
): ChatGoogle {
  return new ChatGoogle({
    apiKey: apiKey(),
    model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
    maxOutputTokens: options.maxTokens ?? 4000,
    maxRetries: 2, // free-tier rate limits are low; do not keep a request waiting on retries
  });
}

/**
 * A separate, tiny model call used only to decide "is this message in scope?".
 * It has no tools, a short prompt, minimal thinking and a small output cap, so it costs a
 * small fraction of a full assistant turn. That is what makes it worth running on every message.
 */
export function createGuardModel(): ChatGoogle {
  return new ChatGoogle({
    apiKey: apiKey(),
    model:
      process.env.GEMINI_GUARD_MODEL ||
      process.env.GEMINI_MODEL ||
      DEFAULT_MODEL,
    maxOutputTokens: 300,
    reasoningEffort: 'minimal',
    maxRetries: 2,
  });
}
