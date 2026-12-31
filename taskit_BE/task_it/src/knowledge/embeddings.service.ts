import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

/**
 * LEARNING NOTE - embeddings.
 * An embedding model maps text to a list of numbers so that texts with similar MEANING end up
 * close together, even with no shared words ("authentication" ~ "login").
 *
 * We use Google's hosted Gemini embedding model (same API key as the chat model). It used to be
 * a small open model running inside this process, but that needed about 1 GB of memory; calling
 * the API keeps the server small enough for free hosting.
 *
 * Vectors are L2-normalised here, so cosine similarity is just a dot product.
 */
export const EMBEDDING_MODEL =
  process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-2';
const DIMENSIONS = 768; // smaller than the model's maximum; plenty for task text, 4x less storage
const BATCH_SIZE = 100; // the API's limit per request; fewer requests = less free-tier quota used
const MAX_ATTEMPTS = 4;
const API = 'https://generativelanguage.googleapis.com/v1beta/models';

/**
 * Gemini similarity scores run high and overlap: on real task text, unrelated passages scored up
 * to ~0.65 while the right passage for a short query could be ~0.58. Ranking, though, was right
 * every time. So this cutoff only drops clear noise; search returns the top few above it and the
 * assistant (which sees each score) decides what actually answers the question.
 */
export const RELEVANCE_THRESHOLD = 0.5;

/** Documents are what we store; queries are what people ask. The model embeds them slightly differently. */
export type EmbeddingKind = 'document' | 'query';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const normalise = (v: number[]) => {
  const length = Math.sqrt(v.reduce((sum, x) => sum + x * x, 0)) || 1;
  return v.map((x) => x / length);
};

@Injectable()
export class EmbeddingsService {
  private readonly logger = new Logger(EmbeddingsService.name);

  readonly model = EMBEDDING_MODEL;

  async embed(
    texts: string[],
    kind: EmbeddingKind = 'document',
  ): Promise<number[][]> {
    if (texts.length === 0) return [];
    const vectors: number[][] = [];
    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      vectors.push(
        ...(await this.embedBatch(texts.slice(i, i + BATCH_SIZE), kind)),
      );
    }
    return vectors;
  }

  private async embedBatch(
    texts: string[],
    kind: EmbeddingKind,
  ): Promise<number[][]> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new ServiceUnavailableException('AI search is not configured.');
    }
    const body = JSON.stringify({
      requests: texts.map((text) => ({
        model: `models/${this.model}`,
        content: { parts: [{ text }] },
        taskType: kind === 'query' ? 'RETRIEVAL_QUERY' : 'RETRIEVAL_DOCUMENT',
        outputDimensionality: DIMENSIONS,
      })),
    });

    for (let attempt = 1; ; attempt++) {
      const response = await fetch(`${API}/${this.model}:batchEmbedContents`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body,
        signal: AbortSignal.timeout(30_000),
      });
      if (response.ok) {
        const data = (await response.json()) as {
          embeddings: { values: number[] }[];
        };
        return data.embeddings.map((e) => normalise(e.values));
      }

      // Rate limited or briefly overloaded: wait and try again (1s, 2s, 4s).
      const retryable = response.status === 429 || response.status >= 500;
      if (retryable && attempt < MAX_ATTEMPTS) {
        await sleep(1000 * 2 ** (attempt - 1));
        continue;
      }
      // Log the detail for us; never pass raw provider text (it can mention keys or billing) on.
      this.logger.warn(
        `Embedding request failed (${response.status}): ${(await response.text()).slice(0, 300)}`,
      );
      const error = new Error(
        response.status === 429
          ? 'Embedding quota exceeded'
          : `Embedding request failed (${response.status})`,
      ) as Error & { status: number };
      error.status = response.status;
      throw error;
    }
  }
}
