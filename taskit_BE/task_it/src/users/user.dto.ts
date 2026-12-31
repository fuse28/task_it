import { IsEmail, IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { Text } from '../common/validation';

export class CreateUserDto {
  @Text(100)
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @MaxLength(72, { message: 'Password must be at most 72 characters' }) // bcrypt ignores bytes past 72
  password: string;

  @IsIn(['personal', 'organization'])
  accountType: string;
}
