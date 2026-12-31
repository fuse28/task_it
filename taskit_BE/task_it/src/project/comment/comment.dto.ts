import { ArrayMaxSize, IsArray, IsOptional } from 'class-validator';
import { Id, LIMITS, Text } from '../../common/validation';

export class CreateCommentDto {
  @Text(LIMITS.comment)
  content: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @Id({ each: true })
  mentionedUserIds?: number[];
}

export class UpdateCommentDto extends CreateCommentDto {}
