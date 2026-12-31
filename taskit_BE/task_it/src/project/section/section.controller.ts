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
import { SectionService } from './section.service';
import {
  CreateTitleDto,
  MovePositionDto,
  UpdateTitleDto,
} from '../../common/dto';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { CurrentUser } from '../../common/current-user.decorator';
import type { AuthUser } from '../../common/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('sections')
export class SectionController {
  constructor(private sectionService: SectionService) {}

  @Get('project/:projectId')
  findAll(
    @Param('projectId', IdPipe) projectId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.sectionService.findAll(projectId, user.id);
  }

  @Post('project/:projectId')
  create(
    @Param('projectId', IdPipe) projectId: number,
    @Body() dto: CreateTitleDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.sectionService.create(projectId, dto.title, user.id);
  }

  @Put(':id/move')
  move(
    @Param('id', IdPipe) id: number,
    @Body() dto: MovePositionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.sectionService.move(id, dto.position, user.id);
  }

  @Put(':id')
  update(
    @Param('id', IdPipe) id: number,
    @Body() dto: UpdateTitleDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.sectionService.update(id, dto, user.id);
  }

  @Delete(':id')
  delete(@Param('id', IdPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.sectionService.delete(id, user.id);
  }
}
