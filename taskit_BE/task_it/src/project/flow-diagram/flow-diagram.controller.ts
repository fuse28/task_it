import { IdPipe } from '../../common/id.pipe';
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
import { CurrentUser } from '../../common/current-user.decorator';
import type { AuthUser } from '../../common/current-user.decorator';
import { FlowDiagramService } from './flow-diagram.service';
import { CreateFlowDiagramDto, UpdateFlowDiagramDto } from './flow-diagram.dto';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('flow-diagrams')
export class FlowDiagramController {
  constructor(private flowDiagramService: FlowDiagramService) {}

  @Get('project/:projectId')
  findAllForProject(
    @Param('projectId', IdPipe) projectId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.flowDiagramService.findAllForProject(projectId, user.id);
  }

  @Get(':id')
  findOne(@Param('id', IdPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.flowDiagramService.findOne(id, user.id);
  }

  @Post()
  create(@Body() dto: CreateFlowDiagramDto, @CurrentUser() user: AuthUser) {
    return this.flowDiagramService.create(dto, user.id);
  }

  @Put(':id')
  update(
    @Param('id', IdPipe) id: number,
    @Body() dto: UpdateFlowDiagramDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.flowDiagramService.update(id, dto, user.id);
  }

  @Delete(':id')
  delete(@Param('id', IdPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.flowDiagramService.delete(id, user.id);
  }
}
