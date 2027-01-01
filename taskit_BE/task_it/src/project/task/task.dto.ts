import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsOptional,
  Matches,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import {
  Optional,
  Id,
  LIMITS,
  Text,
  cleanText,
  nameKey,
} from '../../common/validation';

/** Cleaned labels without blanks or duplicates ("Bug", "bug" and "BUG" are one label). */
function uniqueLabels(values: unknown[]) {
  const seen = new Set<string>();
  const result: unknown[] = [];
  for (const value of values) {
    const label = cleanText(value);
    if (typeof label !== 'string') {
      result.push(label); // left for IsString to reject
      continue;
    }
    const key = nameKey(label);
    if (label === '' || seen.has(key)) continue;
    seen.add(key);
    result.push(label);
  }
  return result;
}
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

  @Text(LIMITS.taskDescription, {
    optional: true,
    allowEmpty: true,
    multiline: true,
  })
  description?: string;

  @Optional()
  @IsArray()
  @ArrayMaxSize(50)
  @Id({ each: true })
  assigneeIds?: number[];

  /**
   * A real calendar date, "YYYY-MM-DD" or a full ISO timestamp with a time zone, between 1970
   * and 2100; or null to clear the due date. (Loose parsing rolled "2026-02-30" over to March
   * and read "2026-001" in the server's own time zone.)
   */
  @IsOptional()
  @ValidateIf((_o, value) => value !== null)
  @IsDateString({ strict: true, strictSeparator: true })
  @Matches(
    /^(19[7-9]\d|20\d\d|2100)-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2}))?$/,
    {
      message: 'dueDate must be a date between 1970 and 2100, like 2027-03-15',
    },
  )
  dueDate?: string | null;

  @Optional()
  @IsIn(TASK_PRIORITIES)
  priority?: (typeof TASK_PRIORITIES)[number];

  @Optional()
  @IsArray()
  @ArrayMaxSize(20)
  @Transform(({ value }: { value: unknown }) =>
    Array.isArray(value) ? uniqueLabels(value) : value,
  )
  @IsString({ each: true })
  @MaxLength(30, { each: true })
  labels?: string[];
}
