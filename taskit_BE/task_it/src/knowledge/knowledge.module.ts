import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmbeddingsService } from './embeddings.service';
import { KnowledgeService } from './knowledge.service';

@Module({
  providers: [KnowledgeService, EmbeddingsService, PrismaService],
  exports: [KnowledgeService],
})
export class KnowledgeModule {}
