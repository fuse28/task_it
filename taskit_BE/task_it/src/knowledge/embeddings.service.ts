import { Injectable, Logger } from '@nestjs/common';

/**
 * LEARNING NOTE - embeddings.
 * An embedding model maps text to a list of numbers (here 384) so that texts with similar
 * MEANING end up close together, even with no shared words ("authentication" ~ "login").
 * Embeddings do not use the chat provider: we run a small open model locally, in this Node
 * process, for free. To use a hosted provider (e.g. Voyage AI) later, only this class changes.
 *
 * The vectors are L2-normalised, so cosine similarity is just a dot product.
 */
export const EMBEDDING_MODEL = 'Xenova/all-MiniLM-L6-v2';
const BATCH_SIZE = 16;

type Extractor = (
  texts: string[],
  options: { pooling: 'mean'; normalize: boolean },
) => Promise<{ tolist(): number[][] }>;

@Injectable()
export class EmbeddingsService {
  private readonly logger = new Logger(EmbeddingsService.name);
  private extractor: Promise<Extractor> | null = null;

  readonly model = EMBEDDING_MODEL;

  /** The model is loaded once, on first use (it downloads about 25 MB the very first time). */
  private load(): Promise<Extractor> {
    if (!this.extractor) {
      this.extractor = (async () => {
        this.logger.log(`Loading embedding model ${EMBEDDING_MODEL}...`);
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { pipeline } = require('@huggingface/transformers');
        const extractor = await pipeline(
          'feature-extraction',
          EMBEDDING_MODEL,
          { dtype: 'q8' },
        );
        this.logger.log('Embedding model ready.');
        return extractor as Extractor;
      })().catch((error) => {
        this.extractor = null; // allow a retry on the next call
        throw error;
      });
    }
    return this.extractor;
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const extractor = await this.load();
    const vectors: number[][] = [];
    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      const output = await extractor(texts.slice(i, i + BATCH_SIZE), {
        pooling: 'mean',
        normalize: true,
      });
      vectors.push(...output.tolist());
    }
    return vectors;
  }
}
