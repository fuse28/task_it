import { IsInt, Max, Min } from 'class-validator';
import { Id, LIMITS, Text } from './validation';

/** Body for creating a section, stage or task. */
export class CreateTitleDto {
  @Text(LIMITS.title)
  title: string;

  @Text(LIMITS.taskDescription, { optional: true, allowEmpty: true })
  description?: string;
}

/** Body for renaming a section or stage. */
export class UpdateTitleDto {
  @Text(LIMITS.title, { optional: true })
  title?: string;
}

/** Body for reordering a section or stage. */
export class MovePositionDto {
  @IsInt()
  @Min(0)
  @Max(100_000)
  position: number;
}

/** Body for moving a task to a stage and position. */
export class MoveTaskDto extends MovePositionDto {
  @Id()
  stageId: number;
}
