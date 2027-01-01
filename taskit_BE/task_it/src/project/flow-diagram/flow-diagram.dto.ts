import { IsDateString, IsOptional } from 'class-validator';
import { Id, LIMITS, Optional, Text } from '../../common/validation';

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

  /**
   * The board's updatedAt when the editor loaded or last saved it. If someone else saved in
   * between, the save is refused (409) instead of silently overwriting their work.
   */
  @Optional()
  @IsDateString({ strict: true })
  baseUpdatedAt?: string;
}
