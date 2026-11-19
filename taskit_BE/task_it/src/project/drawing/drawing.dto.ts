import { IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateDrawingDto {
  @IsInt()
  projectId: number;

  @IsString()
  @IsNotEmpty()
  name: string;
}

export class UpdateDrawingDto {
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  name?: string;

  @IsOptional()
  data?: unknown;
}
