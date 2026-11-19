import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Request,
  UseGuards,
} from '@nestjs/common';
import { DrawingService } from './drawing.service';
import { CreateDrawingDto, UpdateDrawingDto } from './drawing.dto';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('drawings')
export class DrawingController {
  constructor(private drawingService: DrawingService) {}

  @Get('project/:projectId')
  findAllForProject(@Param('projectId') projectId: string, @Request() req) {
    return this.drawingService.findAllForProject(Number(projectId), req.user.id);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req) {
    return this.drawingService.findOne(Number(id), req.user.id);
  }

  @Post()
  create(@Body() dto: CreateDrawingDto, @Request() req) {
    return this.drawingService.create(dto, req.user.id);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateDrawingDto,
    @Request() req,
  ) {
    return this.drawingService.update(Number(id), dto, req.user.id);
  }

  @Delete(':id')
  delete(@Param('id') id: string, @Request() req) {
    return this.drawingService.delete(Number(id), req.user.id);
  }
}
