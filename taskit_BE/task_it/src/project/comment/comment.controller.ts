import { IdPipe } from '../../common/id.pipe';
import {
  Body,
  Controller,
  Delete,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/current-user.decorator';
import type { AuthUser } from '../../common/current-user.decorator';
import { CommentService } from './comment.service';
import { CreateCommentDto, UpdateCommentDto } from './comment.dto';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller()
export class CommentController {
  constructor(private commentService: CommentService) {}

  @Post('tasks/:taskId/comments')
  create(
    @Param('taskId', IdPipe) taskId: number,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.commentService.create(
      taskId,
      user.id,
      dto.content,
      dto.mentionedUserIds,
    );
  }

  @Put('comments/:id')
  update(
    @Param('id', IdPipe) id: number,
    @Body() dto: UpdateCommentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.commentService.update(
      id,
      user.id,
      dto.content,
      dto.mentionedUserIds,
    );
  }

  @Delete('comments/:id')
  delete(@Param('id', IdPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.commentService.delete(id, user.id);
  }
}
