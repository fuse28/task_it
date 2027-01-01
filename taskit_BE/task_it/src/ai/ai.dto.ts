import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsUUID,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Optional, Id, Text } from '../common/validation';
import { TASK_PRIORITIES } from '../project/task/task.dto';

export class PlanTasksDto {
  @Text(500, { multiline: true })
  goal: string;
}

export class PlannedTaskDto {
  @Id()
  stageId: number;

  @Text(200)
  title: string;

  @Text(2000, { optional: true, allowEmpty: true, multiline: true })
  description?: string;

  @Optional()
  @IsIn(TASK_PRIORITIES)
  priority?: (typeof TASK_PRIORITIES)[number];
}

export class ApplyPlanDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => PlannedTaskDto)
  tasks: PlannedTaskDto[];
}

export class ChatDto {
  @Optional()
  @IsUUID()
  threadId?: string;

  @Text(1500, { multiline: true })
  message: string;
}

export class ResumeDto {
  @IsUUID()
  threadId: string;

  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  approvedIds: string[];
}
