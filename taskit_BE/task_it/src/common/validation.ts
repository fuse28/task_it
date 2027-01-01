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
 * Always removed: control characters (ANSI escapes, bells...), zero-width spaces, BOMs and
 * bidi overrides (which make "gnp.exe" display as "exe.png").
 */
const ALWAYS_REMOVED = new RegExp(
  // eslint-disable-next-line no-control-regex -- matching control characters is the point
  '[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\u007F\\u200B\\u2060-\\u2064\\uFEFF\\u202A-\\u202E\\u2066-\\u2069]',
  'g',
);
/** Characters that render as nothing: a text made only of these (and spaces) counts as empty. */
const INVISIBLE = new RegExp(
  // eslint-disable-next-line no-misleading-character-class -- lists invisible marks on purpose
  '[\\s\\u00AD\\u034F\\u115F\\u1160\\u180E\\u200C-\\u200F\\u2800\\u3164\\uFFA0\\uFE00-\\uFE0F]',
  'gu',
);

/**
 * Cleans user-entered text before validation:
 * - Unicode-normalized (NFC), so "Café" typed two different ways is the same text;
 * - lone surrogates (which Postgres rejects with a 500) replaced, control and zero-width
 *   characters removed;
 * - single-line fields have line breaks and tabs turned into spaces;
 * - trimmed, and a text that would render as nothing at all becomes "" (so it counts as empty).
 */
export function cleanText(value: unknown, { multiline = false } = {}) {
  if (typeof value !== 'string') return value;
  let text = value
    .replace(LONE_SURROGATE, '\uFFFD')
    .normalize('NFC')
    .replace(ALWAYS_REMOVED, '');
  if (!multiline) text = text.replace(/[\r\n\t]+/g, ' ');
  text = text.trim();
  return text.replace(INVISIBLE, '') === '' ? '' : text;
}

/** Lower-case, width-folded (NFKC), invisible-free form of a name, for "same name?" checks. */
export function nameKey(name: string) {
  return String(cleanText(name))
    .normalize('NFKC')
    .replace(INVISIBLE, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * The field may be left out, but if it is sent it must be valid. (IsOptional also lets `null`
 * through every other check, so `{"name": null}` reached the services and caused 500s.)
 */
export const Optional = () => ValidateIf((_o, value) => value !== undefined);

/**
 * At most `max` UTF-16 code units: what the frontend's maxLength counts and what is stored.
 * (class-validator's MaxLength counts "a" + U+FE0F as one character, so text could be 3x over.)
 */
const MaxUnits = (max: number) =>
  ValidateBy({
    name: 'maxUnits',
    validator: {
      validate: (v: unknown) => typeof v !== 'string' || v.length <= max,
      defaultMessage: (args) =>
        `${args?.property ?? 'text'} must be at most ${max} characters`,
    },
  });

/**
 * A user-entered text field: cleaned (see cleanText), required unless `optional`, non-blank
 * unless `allowEmpty`, at most `max` characters, and on one line unless `multiline`.
 */
export function Text(
  max: number,
  { optional = false, allowEmpty = false, multiline = false } = {},
) {
  return applyDecorators(
    Transform(({ value }) => cleanText(value, { multiline })),
    ...(optional ? [Optional()] : []),
    IsString(),
    ...(allowEmpty
      ? []
      : [IsNotEmpty({ message: '$property must not be empty' })]),
    MaxUnits(max),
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
