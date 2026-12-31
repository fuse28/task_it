import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../common/current-user.decorator';
import type { AuthUser } from '../common/current-user.decorator';

import { ProjectService } from './project.service';
import {
  CreateProjectDto,
  TransferOwnershipDto,
  UpdateProjectDto,
} from './project.dto';
import { IdPipe } from '../common/id.pipe';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('projects')
@UseGuards(JwtAuthGuard)
export class ProjectController {
  constructor(private readonly projectService: ProjectService) {}

  @Post('create')
  async createProject(
    @Body() createProjectDto: CreateProjectDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.projectService.createProject(createProjectDto, user.id);
  }

  @Get()
  async getAllProjects(@CurrentUser() user: AuthUser) {
    return this.projectService.getAllProjects(user.id);
  }
  @Delete(':id')
  async deleteProject(
    @Param('id', IdPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.projectService.deleteProject(id, user.id);
  }
  @Put(':id')
  async updateProject(
    @Param('id', IdPipe) id: number,
    @Body() dto: UpdateProjectDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.projectService.updateProject(id, dto, user.id);
  }
  @Put(':id/owner')
  async transferOwnership(
    @Param('id', IdPipe) id: number,
    @Body() dto: TransferOwnershipDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.projectService.transferOwnership(id, dto.userId, user.id);
  }
  @Get(':slug')
  async getProjectBySlug(
    @Param('slug') slug: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.projectService.findBySlug(slug, user.id);
  }
}
