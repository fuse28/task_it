import { IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';

export class UpdateTitleDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  title?: string;
}

export class MovePositionDto {
  @IsInt()
  @Min(0)
  position: number;
}
