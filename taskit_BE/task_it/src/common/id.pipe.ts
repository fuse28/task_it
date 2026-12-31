import { BadRequestException, PipeTransform } from '@nestjs/common';

/** Largest value a Postgres INTEGER id column holds. */
export const MAX_ID = 2_147_483_647;

/**
 * Parses a positive whole-number id from the URL. Unlike ParseIntPipe or Number(), it rejects
 * "1.5", "0x10", " 2" and values beyond the INTEGER range, which otherwise reach the database
 * and fail with a 500.
 */
export class IdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    const id = /^[1-9]\d{0,9}$/.test(value) ? Number(value) : NaN;
    if (!(id <= MAX_ID)) throw new BadRequestException('Invalid id');
    return id;
  }
}
