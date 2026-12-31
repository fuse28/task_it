import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsUUID,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Id, Text } from '../common/validation';
import { TASK_PRIORITIES } from '../project/task/task.dto';

export class PlanTasksDto {
  @Text(500)
  goal: string;
}

export class PlannedTaskDto {
  @Id()
  stageId: number;

  @Text(200)
  title: string;

  @Text(2000, { optional: true, allowEmpty: true })
  description?: string;

  @IsOptional()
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
  @IsOptional()
  @IsUUID()
  threadId?: string;

  @Text(1500)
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
