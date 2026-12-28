import { Module } from '@nestjs/common';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectAccessModule } from '../project/project-access.module';
import { TaskModule } from '../project/task/task.module';
import { CommentModule } from '../project/comment/comment.module';
import { AssistantService } from './assistant.service';
import { KnowledgeModule } from '../knowledge/knowledge.module';
import { AiLimiter } from './ai-limiter';
import { UsageService } from './usage.service';

@Module({
  imports: [ProjectAccessModule, TaskModule, CommentModule, KnowledgeModule],
  controllers: [AiController],
  providers: [
    AiService,
    AssistantService,
    AiLimiter,
    UsageService,
    PrismaService,
  ],
})
export class AiModule {}
