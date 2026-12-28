import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { TaskService } from './task.service';
import { UpdateTaskDto } from './task.dto';
import { CreateTitleDto, MoveTaskDto } from '../../common/dto';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { CurrentUser } from '../../common/current-user.decorator';
import type { AuthUser } from '../../common/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('tasks')
export class TaskController {
  constructor(private taskService: TaskService) {}

  @Get('stage/:stageId')
  findAll(
    @Param('stageId', ParseIntPipe) stageId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.taskService.findAll(stageId, user.id);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.taskService.findOne(id, user.id);
  }

  @Post('stage/:stageId')
  create(
    @Param('stageId', ParseIntPipe) stageId: number,
    @Body() dto: CreateTitleDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.taskService.create(
      stageId,
      dto.title,
      dto.description,
      user.id,
    );
  }

  @Put(':id/move')
  move(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MoveTaskDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.taskService.move(id, dto.stageId, dto.position, user.id);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTaskDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.taskService.update(id, dto, user.id);
  }

  @Delete(':id')
  delete(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.taskService.delete(id, user.id);
  }
}
