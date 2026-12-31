import { Module } from '@nestjs/common';
import { TaskService } from './task.service';
import { TaskController } from './task.controller';
import { KnowledgeModule } from '../../knowledge/knowledge.module';
import { ProjectAccessModule } from '../project-access.module';

@Module({
  imports: [ProjectAccessModule, KnowledgeModule],
  controllers: [TaskController],
  providers: [TaskService],
  exports: [TaskService],
})
export class TaskModule {}
