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
    @Param('projectId') projectId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.drawingService.findAllForProject(Number(projectId), user.id);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.drawingService.findOne(Number(id), user.id);
  }

  @Post()
  create(@Body() dto: CreateDrawingDto, @CurrentUser() user: AuthUser) {
    return this.drawingService.create(dto, user.id);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateDrawingDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.drawingService.update(Number(id), dto, user.id);
  }

  @Delete(':id')
  delete(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.drawingService.delete(Number(id), user.id);
  }
}
