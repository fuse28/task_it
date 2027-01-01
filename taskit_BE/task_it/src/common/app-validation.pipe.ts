import {
  ArgumentMetadata,
  BadRequestException,
  ValidationPipe,
} from '@nestjs/common';

/** Deepest nesting accepted in a request body (drawings need ~20). */
export const MAX_BODY_DEPTH = 64;
/** Most keys accepted in one object of a validated body. */
export const MAX_OBJECT_KEYS = 200;

/**
 * DTOs can list fields that hold free-form JSON (whiteboard/diagram data). Those are kept out of
 * class-transformer, whose cost grows with the square of an object's key count, and are only
 * checked for depth. A large whiteboard legitimately has thousands of keys in one object.
 */
export interface RawJsonFields {
  rawJsonFields?: readonly string[];
}

/**
 * Throws if the value nests deeper than MAX_BODY_DEPTH, or (outside raw fields) has an object
 * with more than MAX_OBJECT_KEYS keys. Iterative, so a hostile body can't overflow the stack.
 */
export function assertBodyShape(
  body: unknown,
  rawFields: readonly string[] = [],
) {
  const stack: { value: unknown; depth: number; raw: boolean }[] = [
    { value: body, depth: 0, raw: false },
  ];
  while (stack.length) {
    const { value, depth, raw } = stack.pop()!;
    if (value === null || typeof value !== 'object') continue;
    if (depth > MAX_BODY_DEPTH) {
      throw new BadRequestException('The request data is nested too deeply.');
    }
    const keys = Object.keys(value);
    if (!raw && keys.length > MAX_OBJECT_KEYS) {
      throw new BadRequestException('The request has too many fields.');
    }
    for (const key of keys) {
      stack.push({
        value: (value as Record<string, unknown>)[key],
        depth: depth + 1,
        raw: raw || (depth === 0 && rawFields.includes(key)),
      });
    }
  }
}

/**
 * The app-wide ValidationPipe, with three changes:
 * - Route params are left as strings: the default "transform" turned "0x34" or "52e0" into 52
 *   before IdPipe could reject them. Every numeric param uses IdPipe.
 * - Body shape is checked first (depth, key count), before the costly transform.
 * - Raw JSON fields named by the DTO bypass class-transformer and are re-attached afterwards.
 */
export class AppValidationPipe extends ValidationPipe {
  constructor() {
    super({ whitelist: true, forbidNonWhitelisted: true, transform: true });
  }

  async transform(
    value: unknown,
    metadata: ArgumentMetadata,
  ): Promise<unknown> {
    if (metadata.type === 'param') return value;
    if (metadata.type !== 'body')
      return (await super.transform(value, metadata)) as unknown;

    const rawFields =
      (metadata.metatype as RawJsonFields | undefined)?.rawJsonFields ?? [];
    assertBodyShape(value, rawFields);
    if (!rawFields.length || !value || typeof value !== 'object') {
      return (await super.transform(value, metadata)) as unknown;
    }

    const rest = { ...(value as Record<string, unknown>) };
    const raw: Record<string, unknown> = {};
    for (const field of rawFields) {
      if (field in rest) {
        raw[field] = rest[field];
        delete rest[field];
      }
    }
    const result = (await super.transform(rest, metadata)) as Record<
      string,
      unknown
    >;
    return Object.assign(result, raw);
  }
}
