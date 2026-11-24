import { ServiceUnavailableException } from '@nestjs/common';
import { ChatAnthropic } from '@langchain/anthropic';

/**
 * LEARNING NOTE - the "chat model" is LangChain's wrapper around the Claude API.
 * Everything else in LangChain (prompts, parsers, tools, agents) plugs into this object,
 * so swapping models later means changing only this file.
 *
 * Model: set ANTHROPIC_MODEL in .env to change it. The default is `claude-haiku-5-5`, the
 * cheapest current model, which keeps costs low while learning. For harder requests you can
 * switch to `claude-sonnet-5-5` or `claude-opus-5-5` (stronger, but pricier).
 */
export function createChatModel(): ChatAnthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new ServiceUnavailableException(
      'AI is not configured: add ANTHROPIC_API_KEY to the backend .env and restart.',
    );
  }

  return new ChatAnthropic({
    apiKey,
    model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
    // Thinking tokens count toward this cap, so keep it generous.
    maxTokens: 16000,
    // Note: newer Claude models reject custom temperature/top_p, so we do not set them.
  });
}
