import {
  Body,
  Controller,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../common/current-user.decorator';
import type { AuthUser } from '../common/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AiService } from './ai.service';
import { ApplyPlanDto, ChatDto, PlanTasksDto, ResumeDto } from './ai.dto';
import { AssistantService } from './assistant.service';

@UseGuards(JwtAuthGuard)
@Controller('ai')
export class AiController {
  constructor(
    private aiService: AiService,
    private assistant: AssistantService,
  ) {}

  // Send a message. Returns either a final answer or { status: "awaiting_approval", proposals }.
  @Post('projects/:projectId/chat')
  chat(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: ChatDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assistant.chat(projectId, user.id, dto.message, dto.threadId);
  }

  // Answer a paused run: approve some proposals (the rest are declined) and continue.
  @Post('projects/:projectId/chat/resume')
  resume(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: ResumeDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assistant.resume(
      projectId,
      user.id,
      dto.threadId,
      dto.approvedIds,
    );
  }

  @Post('projects/:projectId/plan-tasks')
  planTasks(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: PlanTasksDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.aiService.planTasks(projectId, dto.goal, user.id);
  }

  @Post('projects/:projectId/apply-plan')
  applyPlan(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: ApplyPlanDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.aiService.applyPlan(projectId, dto.tasks, user.id);
  }
}
