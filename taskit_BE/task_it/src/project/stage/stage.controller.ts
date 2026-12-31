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
import { StageService } from './stage.service';
import {
  CreateTitleDto,
  MovePositionDto,
  UpdateTitleDto,
} from '../../common/dto';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { CurrentUser } from '../../common/current-user.decorator';
import type { AuthUser } from '../../common/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('stages')
export class StageController {
  constructor(private stageService: StageService) {}

  @Get('section/:sectionId')
  findAll(
    @Param('sectionId', IdPipe) sectionId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.stageService.findAll(sectionId, user.id);
  }

  @Post('section/:sectionId')
  create(
    @Param('sectionId', IdPipe) sectionId: number,
    @Body() dto: CreateTitleDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.stageService.create(sectionId, dto.title, user.id);
  }

  @Put(':id/move')
  move(
    @Param('id', IdPipe) id: number,
    @Body() dto: MovePositionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.stageService.move(id, dto.position, user.id);
  }

  @Put(':id')
  update(
    @Param('id', IdPipe) id: number,
    @Body() dto: UpdateTitleDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.stageService.update(id, dto, user.id);
  }

  @Delete(':id')
  delete(@Param('id', IdPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.stageService.delete(id, user.id);
  }
}
