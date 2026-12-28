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
    @Param('projectId') projectId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.flowDiagramService.findAllForProject(
      Number(projectId),
      user.id,
    );
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.flowDiagramService.findOne(Number(id), user.id);
  }

  @Post()
  create(@Body() dto: CreateFlowDiagramDto, @CurrentUser() user: AuthUser) {
    return this.flowDiagramService.create(dto, user.id);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateFlowDiagramDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.flowDiagramService.update(Number(id), dto, user.id);
  }

  @Delete(':id')
  delete(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.flowDiagramService.delete(Number(id), user.id);
  }
}
