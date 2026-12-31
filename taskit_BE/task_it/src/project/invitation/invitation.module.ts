import { Module } from '@nestjs/common';
import { InvitationController } from './invitation.controller';
import { InvitationService } from './invitation.service';
import { ProjectAccessModule } from '../project-access.module';
import { MailModule } from '../../mail/mail.module';

@Module({
  imports: [ProjectAccessModule, MailModule],
  controllers: [InvitationController],
  providers: [InvitationService],
})
export class InvitationModule {}
