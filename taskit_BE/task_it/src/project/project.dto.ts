import { Id, LIMITS, Text } from '../common/validation';

export class CreateProjectDto {
  @Text(LIMITS.projectName)
  name: string;

  @Text(LIMITS.projectDescription, {
    optional: true,
    allowEmpty: true,
    multiline: true,
  })
  description?: string;
}

export class UpdateProjectDto {
  @Text(LIMITS.projectName, { optional: true })
  name?: string;

  @Text(LIMITS.projectDescription, {
    optional: true,
    allowEmpty: true,
    multiline: true,
  })
  description?: string;
}

export class TransferOwnershipDto {
  @Id()
  userId: number;
}
