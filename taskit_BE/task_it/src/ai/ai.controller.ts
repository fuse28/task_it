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
    @Request() req,
  ) {
    return this.assistant.chat(projectId, req.user.id, dto.message, dto.threadId);
  }

  // Answer a paused run: approve some proposals (the rest are declined) and continue.
  @Post('projects/:projectId/chat/resume')
  resume(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: ResumeDto,
    @Request() req,
  ) {
    return this.assistant.resume(projectId, req.user.id, dto.threadId, dto.approvedIds);
  }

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
