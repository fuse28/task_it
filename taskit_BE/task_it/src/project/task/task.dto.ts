import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { Optional, Id, LIMITS, Text, cleanText } from '../../common/validation';
import { Transform } from 'class-transformer';

export const TASK_PRIORITIES = [
  'none',
  'low',
  'medium',
  'high',
  'urgent',
] as const;

export class UpdateTaskDto {
  // Same rules as when the task was created.
  @Text(LIMITS.title, { optional: true })
  title?: string;

  @Text(LIMITS.taskDescription, { optional: true, allowEmpty: true })
  description?: string;

  @Optional()
  @IsArray()
  @ArrayMaxSize(50)
  @Id({ each: true })
  assigneeIds?: number[];

  /** ISO date string, or null to clear the due date. */
  @IsOptional()
  @ValidateIf((_o, value) => value !== null)
  @IsDateString()
  dueDate?: string | null;

  @Optional()
  @IsIn(TASK_PRIORITIES)
  priority?: (typeof TASK_PRIORITIES)[number];

  @Optional()
  @IsArray()
  @ArrayMaxSize(20)
  @Transform(({ value }: { value: unknown }) =>
    Array.isArray(value)
      ? [...new Set(value.map(cleanText))].filter((l) => l !== '')
      : value,
  )
  @IsString({ each: true })
  @MaxLength(30, { each: true })
  labels?: string[];
}
