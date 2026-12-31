import { Module } from '@nestjs/common';
import { CommentService } from './comment.service';
import { CommentController } from './comment.controller';
import { KnowledgeModule } from '../../knowledge/knowledge.module';
import { ProjectAccessModule } from '../project-access.module';

@Module({
  imports: [ProjectAccessModule, KnowledgeModule],
  controllers: [CommentController],
  providers: [CommentService],
  exports: [CommentService],
})
export class CommentModule {}
