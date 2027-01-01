import { ArrayMaxSize, IsArray } from 'class-validator';
import { Optional, Id, LIMITS, Text } from '../../common/validation';

export class CreateCommentDto {
  @Text(LIMITS.comment, { multiline: true })
  content: string;

  @Optional()
  @IsArray()
  @ArrayMaxSize(50)
  @Id({ each: true })
  mentionedUserIds?: number[];
}

export class UpdateCommentDto extends CreateCommentDto {}
