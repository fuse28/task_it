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
import { DrawingService } from './drawing.service';
import { CreateDrawingDto, UpdateDrawingDto } from './drawing.dto';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('drawings')
export class DrawingController {
  constructor(private drawingService: DrawingService) {}

  @Get('project/:projectId')
  findAllForProject(
    @Param('projectId', IdPipe) projectId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.drawingService.findAllForProject(projectId, user.id);
  }

  @Get(':id')
  findOne(@Param('id', IdPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.drawingService.findOne(id, user.id);
  }

  @Post()
  create(@Body() dto: CreateDrawingDto, @CurrentUser() user: AuthUser) {
    return this.drawingService.create(dto, user.id);
  }

  @Put(':id')
  update(
    @Param('id', IdPipe) id: number,
    @Body() dto: UpdateDrawingDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.drawingService.update(id, dto, user.id);
  }

  @Delete(':id')
  delete(@Param('id', IdPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.drawingService.delete(id, user.id);
  }
}
