// project.module.ts
import { Module } from '@nestjs/common';
import { ProjectController } from './project.controller';
import { ProjectService } from './project.service';
import { ProjectAccessModule } from './project-access.module';

@Module({
  imports: [ProjectAccessModule],
  controllers: [ProjectController],
  providers: [ProjectService],
})
export class ProjectModule {}
