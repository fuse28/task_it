import {
  Body,
  Controller,
  Param,
  ParseIntPipe,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AiService } from './ai.service';
import { ApplyPlanDto, PlanTasksDto } from './ai.dto';

@UseGuards(JwtAuthGuard)
@Controller('ai')
export class AiController {
  constructor(private aiService: AiService) {}

  @Post('projects/:projectId/plan-tasks')
  planTasks(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: PlanTasksDto,
    @Request() req,
  ) {
    return this.aiService.planTasks(projectId, dto.goal, req.user.id);
  }

  @Post('projects/:projectId/apply-plan')
  applyPlan(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: ApplyPlanDto,
    @Request() req,
  ) {
    return this.aiService.applyPlan(projectId, dto.tasks, req.user.id);
  }
}
