import { IsOptional } from 'class-validator';
import { Id, LIMITS, Text } from '../../common/validation';

export class CreateFlowDiagramDto {
  @Id()
  projectId: number;

  @Text(LIMITS.boardName)
  name: string;
}

export class UpdateFlowDiagramDto {
  /** Free-form JSON: kept out of class-transformer (see AppValidationPipe). */
  static readonly rawJsonFields = ['data'] as const;

  @Text(LIMITS.boardName, { optional: true })
  name?: string;

  @IsOptional()
  data?: { nodes: unknown[]; edges: unknown[] };
}
