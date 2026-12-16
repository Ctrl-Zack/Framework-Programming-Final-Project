import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';

const SENSITIVE = new Set([
  'passwordHash',
  'tokenHash',
  'failedLoginCount',
  'lastFailedLoginAt',
  'lockedUntil',
  'listenerKey',
  'storedPath',
]);

function strip(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(strip);
  if (
    value !== null &&
    typeof value === 'object' &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value))
      if (!SENSITIVE.has(k)) out[k] = strip(v);
    return out;
  }
  return value;
}

@Injectable()
export class SanitizeResponseInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(map(strip));
  }
}
