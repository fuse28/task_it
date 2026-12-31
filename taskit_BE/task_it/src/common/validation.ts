import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { MAX_ID } from './id.pipe';

/** Text limits, in one place so the frontend and API agree. */
export const LIMITS = {
  title: 200, // task, section, stage
  projectName: 100,
  projectDescription: 2_000,
  boardName: 100, // whiteboard, flow diagram
  taskDescription: 10_000,
  comment: 10_000,
} as const;

const LONE_SURROGATE =
  /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

/**
 * Postgres rejects NUL bytes and broken UTF-16 (lone surrogates) with a 500, so they are
 * removed before validation, and surrounding whitespace is trimmed so "   " counts as empty.
 */
export function cleanText(value: unknown) {
  return typeof value === 'string'
    ? value.replaceAll('\u0000', '').replace(LONE_SURROGATE, '\uFFFD').trim()
    : value;
}

/**
 * A user-entered text field: cleaned, required unless `optional`, non-blank unless
 * `allowEmpty`, and at most `max` characters.
 */
export function Text(
  max: number,
  { optional = false, allowEmpty = false } = {},
) {
  return applyDecorators(
    Transform(({ value }) => cleanText(value)),
    ...(optional ? [IsOptional()] : []),
    IsString(),
    ...(allowEmpty
      ? []
      : [IsNotEmpty({ message: '$property must not be empty' })]),
    MaxLength(max, { message: `$property must be at most ${max} characters` }),
  );
}

/** An id sent in a request body: a positive whole number that fits the INTEGER column. */
export function Id({ each = false } = {}) {
  return applyDecorators(
    IsInt({ each }),
    Min(1, { each }),
    Max(MAX_ID, { each }),
  );
}
