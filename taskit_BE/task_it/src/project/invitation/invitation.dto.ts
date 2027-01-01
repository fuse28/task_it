import { Email } from '../../common/validation';

export class CreateInvitationDto {
  @Email()
  email: string;
}
