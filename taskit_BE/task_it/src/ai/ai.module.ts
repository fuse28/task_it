import { Module } from '@nestjs/common';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectAccessModule } from '../project/project-access.module';
import { TaskModule } from '../project/task/task.module';

@Module({
  imports: [ProjectAccessModule, TaskModule],
  controllers: [AiController],
  providers: [AiService, PrismaService],
})
export class AiModule {}
