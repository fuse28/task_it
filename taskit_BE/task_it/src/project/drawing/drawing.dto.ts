import { IsOptional } from 'class-validator';
import { Id, LIMITS, Text } from '../../common/validation';

export class CreateDrawingDto {
  @Id()
  projectId: number;

  @Text(LIMITS.boardName)
  name: string;
}

export class UpdateDrawingDto {
  @Text(LIMITS.boardName, { optional: true })
  name?: string;

  @IsOptional()
  data?: unknown;
}
