import { IsIn } from 'class-validator';
import { Email, NewPassword, Text } from '../common/validation';

export class CreateUserDto {
  @Text(100)
  name: string;

  @Email()
  email: string;

  @NewPassword()
  password: string;

  @IsIn(['personal', 'organization'])
  accountType: string;
}
