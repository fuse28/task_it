import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/current-user.decorator';
import type { AuthUser } from '../../common/current-user.decorator';
import { InvitationService } from './invitation.service';
import { CreateInvitationDto } from './invitation.dto';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';

@Controller()
export class InvitationController {
  constructor(private invitationService: InvitationService) {}

  @UseGuards(JwtAuthGuard)
  @Post('projects/:projectId/invitations')
  create(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: CreateInvitationDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.invitationService.create(projectId, dto.email, user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('projects/:projectId/invitations')
  list(
    @Param('projectId', ParseIntPipe) projectId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.invitationService.list(projectId, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('projects/:projectId/invitations/:id')
  revoke(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.invitationService.revoke(projectId, id, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('projects/:projectId/members/:userId')
  removeMember(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('userId', ParseIntPipe) userId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.invitationService.removeMember(projectId, userId, user.id);
  }

  /** Public so the invite page can describe the invitation before sign-in. */
  @Get('invitations/:token')
  preview(@Param('token') token: string) {
    return this.invitationService.preview(token);
  }

  @UseGuards(JwtAuthGuard)
  @Post('invitations/:token/accept')
  accept(@Param('token') token: string, @CurrentUser() user: AuthUser) {
    return this.invitationService.accept(token, user);
  }
}
