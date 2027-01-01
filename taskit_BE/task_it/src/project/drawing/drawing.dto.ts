import { IsOptional } from 'class-validator';
import { Id, LIMITS, Text } from '../../common/validation';

export class CreateDrawingDto {
  @Id()
  projectId: number;

  @Text(LIMITS.boardName)
  name: string;
}

export class UpdateDrawingDto {
  /** Free-form JSON: kept out of class-transformer (see AppValidationPipe). */
  static readonly rawJsonFields = ['data'] as const;

  @Text(LIMITS.boardName, { optional: true })
  name?: string;

  @IsOptional()
  data?: unknown;
}
