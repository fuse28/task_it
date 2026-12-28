import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

/** Body for creating a section, stage or task. */
export class CreateTitleDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  description?: string;
}

/** Body for renaming a section or stage. */
export class UpdateTitleDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string;
}

/** Body for reordering a section or stage. */
export class MovePositionDto {
  @IsInt()
  @Min(0)
  position: number;
}

/** Body for moving a task to a stage and position. */
export class MoveTaskDto extends MovePositionDto {
  @IsInt()
  stageId: number;
}
