import { Module } from '@nestjs/common';
import { EmbeddingsService } from './embeddings.service';
import { KnowledgeService } from './knowledge.service';

@Module({
  providers: [KnowledgeService, EmbeddingsService],
  exports: [KnowledgeService],
})
export class KnowledgeModule {}
