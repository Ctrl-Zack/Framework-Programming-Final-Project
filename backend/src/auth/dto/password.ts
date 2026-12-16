import { applyDecorators } from '@nestjs/common';
import { IsStrongPassword, MaxLength } from 'class-validator';

// Shared by register and reset-password: 8-64 chars with upper, lower, digit and symbol.
export const StrongPassword = () =>
  applyDecorators(
    IsStrongPassword(
      {
        minLength: 8,
        minLowercase: 1,
        minUppercase: 1,
        minNumbers: 1,
        minSymbols: 1,
      },
      {
        message:
          'password must be 8-64 characters with an uppercase letter, a lowercase letter, a digit and a symbol',
      },
    ),
    MaxLength(64),
  );
