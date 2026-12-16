import { Module } from '@nestjs/common';
import { CommentService } from './comment.service';
import { CommentController } from './comment.controller';
import { PrismaService } from '../../prisma/prisma.service';
import { KnowledgeModule } from "../../knowledge/knowledge.module";
import { ProjectAccessModule } from '../project-access.module';

@Module({
  imports: [ProjectAccessModule, KnowledgeModule],
  controllers: [CommentController],
  providers: [CommentService, PrismaService],
  exports: [CommentService],
})
export class CommentModule {}
