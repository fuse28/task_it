import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsUUID,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { TASK_PRIORITIES } from '../project/task/task.dto';

export class PlanTasksDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  goal: string;
}

export class PlannedTaskDto {
  @IsInt()
  stageId: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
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

  @IsString()
  @IsNotEmpty()
  @MaxLength(1500)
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
