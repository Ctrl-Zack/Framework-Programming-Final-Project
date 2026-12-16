import { registerDecorator, ValidationOptions } from 'class-validator';
import { dateKeyToDate, toDateKey } from '../utils/dates';

/** A real calendar date in `YYYY-MM-DD` form (rejects `2026-02-30`). */
export function IsDateKey(options?: ValidationOptions) {
  return (object: object, propertyName: string) =>
    registerDecorator({
      name: 'isDateKey',
      target: object.constructor,
      propertyName,
      options: {
        message: `${propertyName} must be a real date in YYYY-MM-DD format`,
        ...options,
      },
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
            return false;
          const date = dateKeyToDate(value);
          return !Number.isNaN(date.getTime()) && toDateKey(date) === value; // round trip catches overflow days
        },
      },
    });
}
