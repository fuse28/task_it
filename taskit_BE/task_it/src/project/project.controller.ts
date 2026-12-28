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
import { CreateProjectDto, UpdateProjectDto } from './project.dto';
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
  async deleteProject(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.projectService.deleteProject(Number(id), user.id);
  }
  @Put(':id')
  async updateProject(
    @Param('id') id: string,
    @Body() dto: UpdateProjectDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.projectService.updateProject(Number(id), dto, user.id);
  }
  @Get(':slug')
  async getProjectBySlug(
    @Param('slug') slug: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.projectService.findBySlug(slug, user.id);
  }
}
