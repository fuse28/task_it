import { ServiceUnavailableException } from '@nestjs/common';
import { ChatAnthropic } from '@langchain/anthropic';

function apiKey() {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    throw new ServiceUnavailableException(
      'AI is not configured: add ANTHROPIC_API_KEY to the backend .env and restart.',
    );
  }
  return key;
}

/**
 * LEARNING NOTE - the "chat model" is LangChain's wrapper around the Claude API.
 * Everything else in LangChain (prompts, parsers, tools, agents) plugs into this object,
 * so swapping models later means changing only this file.
 *
 * Model: set ANTHROPIC_MODEL in .env to change it. The default is `claude-haiku-5-5`, the
 * cheapest current model, which keeps costs low while learning. For harder requests you can
 * switch to `claude-sonnet-5-5` or `claude-opus-5-5` (stronger, but pricier).
 *
 * `maxTokens` is a hard cap on the reply (thinking tokens count toward it). Keep it as small
 * as the job allows: it bounds what one request can cost.
 */
export function createChatModel(options: { maxTokens?: number } = {}): ChatAnthropic {
  return new ChatAnthropic({
    apiKey: apiKey(),
    model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
    maxTokens: options.maxTokens ?? 4000,
    // Note: newer Claude models reject custom temperature/top_p, so we do not set them.
  });
}

/**
 * A separate, tiny model call used only to decide "is this message in scope?".
 * It has no tools, a short prompt, thinking off and a very small output cap, so it costs a
 * small fraction of a full assistant turn. That is what makes it worth running on every message.
 */
export function createGuardModel(): ChatAnthropic {
  return new ChatAnthropic({
    apiKey: apiKey(),
    model: process.env.ANTHROPIC_GUARD_MODEL || process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
    maxTokens: 150,
    thinking: { type: 'disabled' },
  });
}
