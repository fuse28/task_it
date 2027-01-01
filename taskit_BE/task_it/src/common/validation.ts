import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateBy,
  ValidateIf,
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
 * The field may be left out, but if it is sent it must be valid. (IsOptional also lets `null`
 * through every other check, so `{"name": null}` reached the services and caused 500s.)
 */
export const Optional = () => ValidateIf((_o, value) => value !== undefined);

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
    ...(optional ? [Optional()] : []),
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

/** An email address: cleaned like other text first (a broken character used to cause a 500). */
export function Email() {
  return applyDecorators(
    Transform(({ value }) => cleanText(value)),
    IsEmail({}, { message: 'Enter a valid email address' }),
    MaxLength(254),
  );
}

/**
 * A new password. bcrypt ignores everything after 72 *bytes*, so 20 emoji (80 bytes) would
 * silently lose their tail; the limit is on bytes, not characters.
 */
export function NewPassword() {
  return applyDecorators(
    IsString(),
    MinLength(8, { message: 'Password must be at least 8 characters' }),
    ValidateBy({
      name: 'maxBytes',
      validator: {
        validate: (v: unknown) =>
          typeof v === 'string' && Buffer.byteLength(v, 'utf8') <= 72,
        defaultMessage: () =>
          'Password is too long (at most 72 bytes; emoji and accented letters count as several)',
      },
    }),
  );
}
