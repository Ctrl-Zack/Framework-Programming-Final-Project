# Ritmo: Backend Plan (2 days, local environment)

Goal: a complete, tested NestJS API plus a plain HTML developer console, running locally, in two working days, built with Claude Code and as few fix-up rounds as possible.

The plan removes guesswork. Versions are pinned, the database schema and the error-prone code are given verbatim, every step has exact behaviour rules, and every step ends with a gate command that must pass before the next step starts. Contracts (endpoints, status codes, response shapes) are in `ARCHITECTURE.md` section 7-8; product rules are in `PRODUCT_SPEC.md`.

## 0. How to run this plan with Claude Code

1. Work through steps B0 to B12 **in order**. One step per Claude Code session prompt:
   > Implement step Bn of BACKEND_PLAN.md exactly. Follow CLAUDE.md. Write the step's tests. Run the step's gate and fix until it passes. Do not start the next step.
2. A step is done only when its **gate** passes. After each green gate, Claude gives the split commit commands (lowercase, for example `bn: <change>`); the user commits and pushes.
3. If a gate fails twice for the same reason, stop and read section 6 (known pitfalls) before changing code.
4. Never edit a test to make it pass unless the test contradicts this plan or `ARCHITECTURE.md`. Never lower the coverage threshold.
5. Anything not specified here: ask the user (with a recommended option consistent with `ARCHITECTURE.md`), then record the answer in `DECISIONS.md`.

**Realistic timing.** About 18-20 focused hours. Day 1: B0-B5. Day 2: B6-B12. If day 1 overruns, use the cut line in section 7.

## 1. Toolchain and dependencies

| Tool | Version | Check |
| --- | --- | --- |
| Node.js | 22 LTS | `node -v` shows v22.x |
| pnpm | 10.x | `pnpm -v` |
| Docker + Compose | any recent | `docker compose version` |
| NestJS CLI | 11 | via `pnpm dlx @nestjs/cli@11` |
| PostgreSQL | 16 (Docker, host port 5433) | |
| Prisma | **6.x, not 7** | `pnpm prisma -v` |

### 1.1 Scaffold commands (B0 runs these)

```bash
# from the repo root (finale/, already a git repo, ADR-039)
pnpm dlx @nestjs/cli@11 new backend --package-manager pnpm --skip-git --strict
cd backend
```

Before installing anything else, add this to `backend/package.json` (top level) so pnpm 10 runs the install scripts Prisma and sharp need:

```json
"pnpm": {
  "onlyBuiltDependencies": ["@nestjs/core", "@prisma/client", "@prisma/engines", "prisma", "sharp", "@scarf/scarf"]
}
```

Then:

```bash
pnpm add @nestjs/config@^4 @nestjs/jwt@^11 @nestjs/swagger@^11 @nestjs/throttler@^6 @nestjs/event-emitter@^3 @nestjs/schedule@^6
pnpm add @prisma/client@^6 @node-rs/argon2@^2 cookie-parser helmet@^8 sharp@^0.35.5 music-metadata@7.14.0 nodemailer sanitize-html class-validator class-transformer dotenv
pnpm add -D prisma@^6 dotenv-cli @types/cookie-parser @types/nodemailer @types/sanitize-html @types/multer
pnpm add -D jest@^29 ts-jest@^29 @types/jest@^29 supertest @types/supertest
```

Rules:
- If pnpm prints a **peer dependency warning** for an `@nestjs/*` package, install the previous major of that package. All `@nestjs/*` packages must target Nest 11.
- `music-metadata` must stay at **7.14.0** (last CommonJS release; 8+ is ESM-only and breaks Jest).
- Do **not** add `file-type`, `uuid`, `nanoid`, `passport`, `bcrypt`, `argon2`, handlebars or `@nestjs-modules/mailer`. Their jobs are covered by code in this plan.
- Any extra dependency must ship CommonJS (check its `package.json`: no `"type": "module"` without a `require` export).

### 1.2 Files to write verbatim in B0

**`docker-compose.yml`** (repo root)

```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: ritmo
      POSTGRES_PASSWORD: ritmo
      POSTGRES_DB: ritmo
    ports:
      - "5433:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./docker/postgres-init.sql:/docker-entrypoint-initdb.d/init.sql:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ritmo"]
      interval: 5s
      retries: 10
  mailpit:
    image: axllent/mailpit:latest
    ports:
      - "1025:1025"
      - "8025:8025"
volumes:
  pgdata:
```

**`docker/postgres-init.sql`**

```sql
CREATE DATABASE ritmo_test;
```

(The init script only runs when the volume is first created. If `ritmo_test` is missing: `docker compose down -v && docker compose up -d`.)

**`backend/.env.example`** (copy to `.env`)

```dotenv
NODE_ENV=development
PORT=3000
APP_URL=http://localhost:3000
CORS_ORIGINS=http://localhost:3000,http://localhost:5173
DATABASE_URL=postgresql://ritmo:ritmo@localhost:5433/ritmo?schema=public
JWT_ACCESS_SECRET=dev-access-secret-change-me-0123456789abcdef
JWT_STREAM_SECRET=dev-stream-secret-change-me-0123456789abcdef
JWT_ACCESS_TTL_SEC=900
STREAM_TOKEN_TTL_SEC=7200
REFRESH_TTL_DAYS=7
COOKIE_SECURE=false
UPLOAD_DIR=./uploads
SMTP_HOST=localhost
SMTP_PORT=1025
MAIL_FROM=Ritmo <no-reply@ritmo.local>
THROTTLE_LIMIT=100
SEED_ADMIN_PASSWORD="Admin#12345"  # quoted: an unquoted # starts a comment in .env files
```

`APP_URL` is the base for links in emails. It points to the dev console (`:3000`) during backend work and changes to `http://localhost:5173` when the React app exists.

**`backend/.env.test`** (committed; contains no real secrets)

```dotenv
NODE_ENV=test
PORT=3001
APP_URL=http://localhost:3000
CORS_ORIGINS=http://localhost:3000
DATABASE_URL=postgresql://ritmo:ritmo@localhost:5433/ritmo_test?schema=public
JWT_ACCESS_SECRET=test-access-secret-0123456789abcdef0123
JWT_STREAM_SECRET=test-stream-secret-0123456789abcdef0123
JWT_ACCESS_TTL_SEC=900
STREAM_TOKEN_TTL_SEC=7200
REFRESH_TTL_DAYS=7
COOKIE_SECURE=false
UPLOAD_DIR=./tmp-test-uploads
SMTP_HOST=localhost
SMTP_PORT=1025
MAIL_FROM=Ritmo <no-reply@ritmo.local>
THROTTLE_LIMIT=100000
SEED_ADMIN_PASSWORD="Admin#12345"  # quoted: an unquoted # starts a comment in .env files
```

**`backend/.gitignore`** additions: `.env`, `uploads/`, `tmp-test-uploads/`, `coverage-e2e/`.

**`backend/tsconfig.json`** (replace the generated one)

```json
{
  "compilerOptions": {
    "module": "commonjs",
    "moduleResolution": "node",
    "target": "ES2022",
    "lib": ["ES2022"],
    "declaration": true,
    "removeComments": true,
    "emitDecoratorMetadata": true,
    "experimentalDecorators": true,
    "allowSyntheticDefaultImports": true,
    "esModuleInterop": true,
    "resolveJsonModule": true,
    "sourceMap": true,
    "outDir": "./dist",
    "baseUrl": "./",
    "incremental": true,
    "skipLibCheck": true,
    "strict": true,
    "strictPropertyInitialization": false,
    "noFallthroughCasesInSwitch": true,
    "forceConsistentCasingInFileNames": true
  }
}
```

**`backend/tsconfig.build.json`**

```json
{
  "extends": "./tsconfig.json",
  "exclude": ["node_modules", "dist", "test", "prisma", "public", "**/*spec.ts"]
}
```

(Excluding `prisma` keeps the build output at `dist/main.js`.)

**`backend/nest-cli.json`**

```json
{
  "$schema": "https://json.schemastore.org/nest-cli",
  "collection": "@nestjs/schematics",
  "sourceRoot": "src",
  "compilerOptions": {
    "deleteOutDir": true,
    "plugins": [{ "name": "@nestjs/swagger", "options": { "classValidatorShim": true, "introspectComments": true } }]
  }
}
```

**`backend/test/jest-e2e.json`**

```json
{
  "rootDir": "..",
  "moduleFileExtensions": ["js", "json", "ts"],
  "testEnvironment": "node",
  "testRegex": "test/.*\\.e2e-spec\\.ts$",
  "transform": { "^.+\\.(t|j)s$": "ts-jest" },
  "setupFiles": ["<rootDir>/test/setup-env.ts"],
  "testTimeout": 30000,
  "collectCoverageFrom": ["src/**/*.ts", "!src/main.ts", "!src/**/*.module.ts", "!src/**/dto/**", "!src/**/*.d.ts"],
  "coverageDirectory": "coverage-e2e",
  "coverageReporters": ["text-summary", "text", "html"],
  "coverageThreshold": { "global": { "lines": 70, "statements": 70 } }
}
```

**`backend/test/setup-env.ts`**

```ts
import { config } from 'dotenv';

config({ path: '.env.test', override: true });
process.env.NODE_ENV = 'test';
```

**`backend/package.json`** scripts (merge into the generated ones; delete the generated unit `test`, `test:watch`, `test:debug` scripts and `src/app.controller.spec.ts`)

```json
"scripts": {
  "build": "nest build",
  "start": "nest start",
  "start:dev": "nest start --watch",
  "start:prod": "node dist/main",
  "lint": "eslint \"{src,test}/**/*.ts\" --fix",
  "postinstall": "prisma generate",
  "db:migrate": "prisma migrate dev",
  "db:seed": "prisma db seed",
  "db:reset": "prisma migrate reset --force",
  "pretest:e2e": "dotenv -e .env.test -- prisma migrate reset --force --skip-seed --skip-generate",
  "test:e2e": "jest --config test/jest-e2e.json --runInBand",
  "pretest:cov": "dotenv -e .env.test -- prisma migrate reset --force --skip-seed --skip-generate",
  "test:cov": "jest --config test/jest-e2e.json --runInBand --coverage"
},
"prisma": { "seed": "ts-node --transpile-only prisma/seed.ts" }
```

Also remove the generated `"jest": { ... }` block from `package.json` (the E2E config file replaces it). Do not create `prisma.config.ts` (it changes how Prisma loads `.env`).

## 2. Shared code to write verbatim

These pieces are where vibecoded backends usually break. Use them as written.

### 2.1 `src/configure-app.ts` (used by `main.ts` and every test)

```ts
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { join } from 'path';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { SanitizeResponseInterceptor } from './common/interceptors/sanitize-response.interceptor';

export function configureApp(app: NestExpressApplication): void {
  const uploadDir = process.env.UPLOAD_DIR ?? './uploads';

  app.set('trust proxy', 'loopback');
  app.setGlobalPrefix('api');

  const withCsp = helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'upgrade-insecure-requests': null,
        'img-src': ["'self'", 'data:', 'blob:'],
        'media-src': ["'self'", 'blob:'],
      },
    },
  });
  const withoutCsp = helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } });
  app.use((req: Request, res: Response, next: NextFunction) =>
    req.path.startsWith('/api/docs') ? withoutCsp(req, res, next) : withCsp(req, res, next),
  );

  app.use(cookieParser());
  app.enableCors({
    origin: (process.env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new SanitizeResponseInterceptor());
  app.useStaticAssets(join(process.cwd(), uploadDir, 'images'), { prefix: '/uploads/images/', maxAge: '7d' });
  app.useStaticAssets(join(process.cwd(), 'public'), { extensions: ['html'] });
}
```

### 2.2 `src/main.ts`

```ts
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureApp } from './configure-app';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);
  const doc = new DocumentBuilder().setTitle('Ritmo API').setVersion('1.0').addBearerAuth().build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, doc));
  await app.listen(Number(process.env.PORT ?? 3000));
}
void bootstrap();
```

### 2.3 `src/app.module.ts` (shape; feature modules are added step by step)

```ts
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: process.env.NODE_ENV === 'test' ? '.env.test' : '.env', validate: validateEnv }),
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: Number(process.env.THROTTLE_LIMIT ?? 100) }],
      skipIf: () => process.env.NODE_ENV === 'test',
    }),
    EventEmitterModule.forRoot(),
    ...(process.env.NODE_ENV === 'test' ? [] : [ScheduleModule.forRoot()]),
    JwtModule.register({ global: true }),
    PrismaModule,
    // feature modules...
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
```

`validateEnv` (`src/config/env.validation.ts`) throws if any of these is missing: `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_STREAM_SECRET`, `APP_URL`, `UPLOAD_DIR`, `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM`; and if either JWT secret is shorter than 32 characters. It returns the config object unchanged.

### 2.4 `src/common/filters/all-exceptions.filter.ts`

```ts
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();
    let status = 500;
    let message: string | string[] = 'Internal server error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      message = typeof body === 'string' ? body : ((body as { message?: string | string[] }).message ?? exception.message);
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') { status = 409; message = 'Resource already exists'; }
      else if (exception.code === 'P2025') { status = 404; message = 'Resource not found'; }
      else if (exception.code === 'P2003') { status = 400; message = 'Invalid reference'; }
      else this.logger.error(exception);
    } else {
      this.logger.error(exception);
    }

    if (res.headersSent) return;
    res.status(status).json({
      statusCode: status,
      error: HttpStatus[status] ?? 'ERROR',
      message,
      path: req.originalUrl.split('?')[0],
      timestamp: new Date().toISOString(),
    });
  }
}
```

### 2.5 `src/common/interceptors/sanitize-response.interceptor.ts` (safety net; mappers are the main defence)

```ts
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map, Observable } from 'rxjs';

const SENSITIVE = new Set(['passwordHash', 'tokenHash', 'failedLoginCount', 'lastFailedLoginAt', 'lockedUntil', 'listenerKey', 'storedPath']);

function strip(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(strip);
  if (value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) if (!SENSITIVE.has(k)) out[k] = strip(v);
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
```

### 2.6 `src/common/guards/jwt-auth.guard.ts`

Own guard, no Passport. Public routes never fail in the guard: they attach the user when a valid token is present and otherwise continue as anonymous (this keeps `/auth/refresh` working with an expired header).

```ts
export type AuthUser = { id: string; role: Role; username: string; emailVerified: boolean; artistId: string | null };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [ctx.getHandler(), ctx.getClass()]) ?? false;
    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;

    if (!token) {
      if (isPublic) return true;
      throw new UnauthorizedException('Missing access token');
    }

    let sub: string;
    try {
      ({ sub } = await this.jwt.verifyAsync<{ sub: string }>(token, { secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET') }));
    } catch {
      if (isPublic) return true;
      throw new UnauthorizedException('Invalid or expired access token');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: sub },
      select: { id: true, role: true, username: true, emailVerifiedAt: true, suspendedAt: true, artist: { select: { id: true } } },
    });
    if (!user || user.suspendedAt) {
      if (isPublic) return true;
      if (!user) throw new UnauthorizedException('User no longer exists');
      throw new ForbiddenException('Account suspended');
    }
    req.user = { id: user.id, role: user.role, username: user.username, emailVerified: !!user.emailVerifiedAt, artistId: user.artist?.id ?? null };
    return true;
  }
}
```

`RolesGuard`: read `@Roles(...)` metadata; none -> allow; no `req.user` -> 401; role not listed -> 403 `Insufficient role`. Decorators: `@Public()` = `SetMetadata(IS_PUBLIC_KEY, true)`, `@Roles(...roles)` = `SetMetadata(ROLES_KEY, roles)`, `@CurrentUser()` returns `req.user` (type `AuthUser | undefined`).

### 2.7 `src/common/files/detect-file-type.ts` (file signatures; replaces `file-type`)

```ts
export type DetectedType = 'jpeg' | 'png' | 'webp' | 'mp3' | 'flac' | 'wav' | 'ogg';

export function detectFileType(b: Buffer): DetectedType | null {
  if (b.length < 12) return null;
  const ascii = (start: number, end: number) => b.subarray(start, end).toString('latin1');
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') return 'wav';
  if (ascii(0, 4) === 'fLaC') return 'flac';
  if (ascii(0, 4) === 'OggS') return 'ogg';
  if (ascii(0, 3) === 'ID3') return 'mp3';
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return 'mp3';
  return null;
}

export const IMAGE_TYPES: DetectedType[] = ['jpeg', 'png', 'webp'];
export const AUDIO_TYPES: DetectedType[] = ['mp3', 'flac', 'wav', 'ogg'];
export const AUDIO_MIME: Record<string, string> = { mp3: 'audio/mpeg', flac: 'audio/flac', wav: 'audio/wav', ogg: 'audio/ogg' };
export const LIMITS = { audio: 20 * 1024 * 1024, cover: 5 * 1024 * 1024, avatar: 2 * 1024 * 1024 } as const;
```

### 2.8 `src/common/utils/dates.ts`

```ts
const JKT_OFFSET_MS = 7 * 60 * 60 * 1000; // Asia/Jakarta, UTC+7, no DST

export function jakartaDateKey(d: Date = new Date()): string {
  return new Date(d.getTime() + JKT_OFFSET_MS).toISOString().slice(0, 10);
}
export function dateKeyToDate(key: string): Date {
  return new Date(`${key}T00:00:00.000Z`); // value for @db.Date columns
}
export function addDays(key: string, n: number): string {
  const d = dateKeyToDate(key);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function jakartaDayStartUtc(key: string): Date {
  return new Date(dateKeyToDate(key).getTime() - JKT_OFFSET_MS);
}
export function daysBetweenInclusive(from: string, to: string): string[] {
  const out: string[] = [];
  for (let k = from; k <= to; k = addDays(k, 1)) out.push(k);
  return out;
}
export function toDateKey(d: Date): string {
  return d.toISOString().slice(0, 10); // for values read from @db.Date columns
}
```

### 2.9 `src/common/utils/slugify.ts` and `sanitize.ts`

```ts
export function slugify(input: string): string {
  const s = input
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return s || 'untitled';
}
```

Unique slug: query existing slugs that start with the base (scoped per artist for albums, global for artists); if the base is taken, append `-2`, `-3`, ... until free.

```ts
import sanitizeHtml from 'sanitize-html';
// sanitize-html HTML-encodes the text it keeps; decode it so plain text is stored (ADR-045). `&amp;` last.
const ENTITIES: [RegExp, string][] = [[/&lt;/g, '<'], [/&gt;/g, '>'], [/&quot;/g, '"'], [/&#39;/g, "'"], [/&amp;/g, '&']];
export const cleanText = (v: string): string => {
  const stripped = sanitizeHtml(v, { allowedTags: [], allowedAttributes: {} });
  return ENTITIES.reduce((text, [pattern, char]) => text.replace(pattern, char), stripped).trim();
};
```

The database holds plain text; whatever renders it escapes it (React does by default, emails use `esc()`).

Apply `cleanText` in DTOs with `@Transform(({ value }) => (typeof value === 'string' ? cleanText(value) : value))` on every free-text field (display name, bio, titles, descriptions, lyrics, reasons, report details, notes).

### 2.10 Pagination

```ts
export class PaginationQueryDto {
  @Type(() => Number) @IsInt() @Min(1) page: number = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(50) limit: number = 20;
}
export type Paginated<T> = { data: T[]; meta: { page: number; limit: number; total: number; totalPages: number } };
export const skipTake = (q: PaginationQueryDto) => ({ skip: (q.page - 1) * q.limit, take: q.limit });
export const paginate = <T>(data: T[], total: number, q: PaginationQueryDto): Paginated<T> =>
  ({ data, meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) } });
```

Query DTOs extend `PaginationQueryDto`. Booleans in query or multipart fields use `@Transform(({ value }) => value === true || value === 'true')` plus `@IsBoolean()`. Arrays from repeated query keys use `@Transform(({ value }) => (value === undefined ? undefined : [].concat(value).map(Number)))` plus `@IsInt({ each: true })`. Never enable implicit conversion (it turns `"false"` into `true`).

### 2.11 Catalogue code (atomic, inside the track-creation transaction)

```ts
const year = Number(jakartaDateKey().slice(0, 4));
const [{ value }] = await tx.$queryRaw<{ value: number }[]>`
  INSERT INTO "CodeCounter" ("year", "value") VALUES (${year}, 1)
  ON CONFLICT ("year") DO UPDATE SET "value" = "CodeCounter"."value" + 1
  RETURNING "value"`;
const code = `RTM-${year}-${String(value).padStart(6, '0')}`;
```

### 2.12 Range parsing (stream module)

```ts
export function parseRange(header: string | undefined, size: number): { start: number; end: number } | 'invalid' | null {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === '' && m[2] === '')) return 'invalid';
  let start: number;
  let end: number;
  if (m[1] === '') {
    const suffix = Number(m[2]);
    if (suffix === 0) return 'invalid';
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start > end || start >= size) return 'invalid';
  return { start, end };
}
```

### 2.13 Test fixtures generator `test/fixtures/make-fixtures.ts` (no binary files in the repo)

```ts
import sharp from 'sharp';

export function makeWav(seconds: number, freq = 440, sampleRate = 8000): Buffer {
  const samples = Math.floor(seconds * sampleRate);
  const dataSize = samples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + dataSize, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24); buf.writeUInt32LE(sampleRate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < samples; i++) {
    buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * freq * i) / sampleRate) * 8000), 44 + i * 2);
  }
  return buf;
}

export function makePng(width: number, height: number, color = '#e4572e'): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: color } }).png().toBuffer();
}

export const fakeMp3 = (): Buffer => Buffer.from('this is not audio, just text pretending to be an mp3 file');
export const oversized = (bytes: number): Buffer => Buffer.alloc(bytes, 1);
```

A 6 s WAV is about 96 KB and a 40 s WAV about 640 KB; both parse with `music-metadata`.

### 2.14 Test utilities `test/utils/app.ts`

```ts
import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import { rm } from 'fs/promises';
import request from 'supertest';
import { hash } from '@node-rs/argon2';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/configure-app';
import { PrismaService } from '../../src/prisma/prisma.service';
import { MailService } from '../../src/mail/mail.service';
import { GENRES } from '../../src/common/constants/genres';

export type Ctx = { app: NestExpressApplication; prisma: PrismaService; mail: { send: jest.Mock } };

export async function createTestApp(): Promise<Ctx> {
  const mail = { send: jest.fn().mockResolvedValue(undefined) };
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MailService).useValue(mail)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();
  return { app, prisma: app.get(PrismaService), mail };
}

export async function resetDb(prisma: PrismaService): Promise<void> {
  if (!process.env.DATABASE_URL?.includes('ritmo_test')) throw new Error('Refusing to reset a non-test database');
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (rows.length) {
    const list = rows.map((r) => `"public"."${r.tablename}"`).join(', ');
    await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE;`); // table names come from the catalog, not user input
  }
  await prisma.genre.createMany({ data: GENRES });
}

export async function closeTestApp(ctx: Ctx): Promise<void> {
  await resetDb(ctx.prisma);
  await ctx.app.close();
  await rm(process.env.UPLOAD_DIR!, { recursive: true, force: true });
}

export const PASSWORD = 'Str0ng#Pass';

export async function createUser(
  ctx: Ctx,
  opts: { role?: 'LISTENER' | 'ARTIST' | 'ADMIN'; username?: string; verified?: boolean; artistName?: string } = {},
) {
  const role = opts.role ?? 'LISTENER';
  const username = (opts.username ?? `${role.toLowerCase()}_${Math.random().toString(36).slice(2, 8)}`).toLowerCase();
  const user = await ctx.prisma.user.create({
    data: {
      email: `${username}@test.local`, username, displayName: username, role,
      passwordHash: await hash(PASSWORD),
      emailVerifiedAt: opts.verified === false ? null : new Date(),
      ...(role === 'ARTIST' && {
        artist: { create: { artistName: opts.artistName ?? `Artist ${username}`, slug: username.replace(/_/g, '-') } },
      }),
    },
    include: { artist: true },
  });
  const res = await request(ctx.app.getHttpServer()).post('/api/auth/login').send({ email: user.email, password: PASSWORD }).expect(200);
  const cookie = res.headers['set-cookie'] as unknown as string[];
  return { user, token: res.body.accessToken as string, cookie, auth: { Authorization: `Bearer ${res.body.accessToken}` } };
}
```

Every test file:

```ts
let ctx: Ctx;
beforeAll(async () => { ctx = await createTestApp(); });
beforeEach(async () => { await resetDb(ctx.prisma); ctx.mail.send.mockClear(); /* create users and tokens here */ });
afterAll(async () => { await closeTestApp(ctx); });
```

`src/common/constants/genres.ts` exports `GENRES = [{ id: 1, name: 'Pop', slug: 'pop' }, ...]` for the 10 genres in `PRODUCT_SPEC.md` section 8 with explicit ids 1-10. After `createMany` with explicit ids, nothing else inserts genres, so the sequence is never used.

## 3. Prisma schema (`backend/prisma/schema.prisma`, verbatim)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  LISTENER
  ARTIST
  ADMIN
}

enum AlbumType {
  SINGLE
  EP
  ALBUM
}

enum ReleaseStatus {
  DRAFT
  PENDING_REVIEW
  PUBLISHED
  REJECTED
  TAKEN_DOWN
}

enum CassetteStyle {
  CLASSIC
  CHROME
  METAL
  CLEAR
}

enum Visibility {
  PUBLIC
  PRIVATE
  UNLISTED
}

enum CollabRole {
  EDITOR
  VIEWER
}

enum InviteStatus {
  PENDING
  ACCEPTED
  DECLINED
}

enum FileKind {
  AUDIO
  COVER
  AVATAR
  PLAYLIST_COVER
}

enum EmailTokenType {
  VERIFY_EMAIL
  RESET_PASSWORD
}

enum ReportTarget {
  TRACK
  ALBUM
  PLAYLIST
}

enum ReportReason {
  COPYRIGHT
  OFFENSIVE
  SPAM
  OTHER
}

enum ReportStatus {
  OPEN
  DISMISSED
  ACTION_TAKEN
}

model User {
  id                String    @id @default(uuid())
  email             String    @unique
  username          String    @unique
  displayName       String
  passwordHash      String
  role              Role      @default(LISTENER)
  emailVerifiedAt   DateTime?
  suspendedAt       DateTime?
  bio               String?
  avatarId          String?   @unique
  emailPrefs        Json      @default("{\"newReleases\":true,\"weeklyReport\":true}")
  failedLoginCount  Int       @default(0)
  lastFailedLoginAt DateTime?
  lockedUntil       DateTime?
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt

  avatar          FileAsset?             @relation("UserAvatar", fields: [avatarId], references: [id], onDelete: SetNull)
  files           FileAsset[]            @relation("FileOwner")
  artist          ArtistProfile?
  refreshTokens   RefreshToken[]
  emailTokens     EmailToken[]
  playlists       Playlist[]             @relation("PlaylistOwner")
  collaborations  PlaylistCollaborator[]
  addedEntries    PlaylistTrack[]        @relation("EntryAddedBy")
  plays           Play[]
  trackLikes      TrackLike[]
  albumSaves      AlbumSave[]
  follows         Follow[]
  reports         Report[]               @relation("Reporter")
  resolvedReports Report[]               @relation("Resolver")
  statusLogs      ReleaseStatusLog[]
}

model RefreshToken {
  id           String    @id @default(uuid())
  userId       String
  tokenHash    String    @unique
  familyId     String
  expiresAt    DateTime
  revokedAt    DateTime?
  replacedById String?
  createdAt    DateTime  @default(now())
  user         User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([familyId])
  @@index([userId])
}

model EmailToken {
  id        String         @id @default(uuid())
  userId    String
  type      EmailTokenType
  tokenHash String         @unique
  expiresAt DateTime
  usedAt    DateTime?
  createdAt DateTime       @default(now())
  user      User           @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, type])
}

model ArtistProfile {
  id                String    @id @default(uuid())
  userId            String    @unique
  artistName        String    @unique
  slug              String    @unique
  storageUsedBytes  Int       @default(0)
  storageQuotaBytes Int       @default(524288000)
  quotaWarnedAt     DateTime?
  createdAt         DateTime  @default(now())

  user       User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  albums     Album[]
  followers  Follow[]
  featuredOn TrackArtist[]
}

model Genre {
  id     Int     @id @default(autoincrement())
  name   String  @unique
  slug   String  @unique
  albums Album[]
}

model Album {
  id                String        @id @default(uuid())
  artistId          String
  genreId           Int
  title             String
  slug              String
  type              AlbumType
  status            ReleaseStatus @default(DRAFT)
  releaseDate       DateTime      @db.Date
  publishedAt       DateTime?
  submittedAt       DateTime?
  description       String?
  coverId           String?       @unique
  cassetteColor     String        @default("#E4572E")
  cassetteStyle     CassetteStyle @default(CLASSIC)
  rightsConfirmedAt DateTime?
  deletedAt         DateTime?
  createdAt         DateTime      @default(now())
  updatedAt         DateTime      @updatedAt

  artist     ArtistProfile      @relation(fields: [artistId], references: [id], onDelete: Cascade)
  genre      Genre              @relation(fields: [genreId], references: [id])
  cover      FileAsset?         @relation("AlbumCover", fields: [coverId], references: [id], onDelete: SetNull)
  tracks     Track[]
  statusLogs ReleaseStatusLog[]
  saves      AlbumSave[]

  @@unique([artistId, slug])
  @@index([status, releaseDate])
  @@index([title])
}

model Track {
  id          String   @id @default(uuid())
  albumId     String
  code        String   @unique
  title       String
  trackNumber Int
  durationSec Int
  explicit    Boolean  @default(false)
  hidden      Boolean  @default(false)
  lyrics      String?
  audioId     String?  @unique
  playCount   Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  album           Album            @relation(fields: [albumId], references: [id], onDelete: Cascade)
  audio           FileAsset?       @relation("TrackAudio", fields: [audioId], references: [id], onDelete: SetNull)
  featuredArtists TrackArtist[]
  plays           Play[]
  dailyStats      TrackDailyStat[]
  likes           TrackLike[]
  playlistEntries PlaylistTrack[]

  @@unique([albumId, trackNumber])
  @@index([title])
}

model TrackArtist {
  trackId  String
  artistId String
  track    Track         @relation(fields: [trackId], references: [id], onDelete: Cascade)
  artist   ArtistProfile @relation(fields: [artistId], references: [id], onDelete: Cascade)

  @@id([trackId, artistId])
}

model ReleaseStatusLog {
  id         String         @id @default(uuid())
  albumId    String
  actorId    String?
  fromStatus ReleaseStatus?
  toStatus   ReleaseStatus
  reason     String?
  createdAt  DateTime       @default(now())
  album      Album          @relation(fields: [albumId], references: [id], onDelete: Cascade)
  actor      User?          @relation(fields: [actorId], references: [id], onDelete: SetNull)

  @@index([albumId, createdAt])
}

model Playlist {
  id              String     @id @default(uuid())
  ownerId         String
  title           String
  description     String?
  visibility      Visibility @default(PRIVATE)
  allowDuplicates Boolean    @default(false)
  coverId         String?    @unique
  cassetteColor   String     @default("#2E86AB")
  createdAt       DateTime   @default(now())
  updatedAt       DateTime   @updatedAt

  owner         User                   @relation("PlaylistOwner", fields: [ownerId], references: [id], onDelete: Cascade)
  cover         FileAsset?             @relation("PlaylistCover", fields: [coverId], references: [id], onDelete: SetNull)
  entries       PlaylistTrack[]
  collaborators PlaylistCollaborator[]

  @@index([ownerId])
  @@index([title])
}

model PlaylistTrack {
  id         String   @id @default(uuid())
  playlistId String
  trackId    String
  addedById  String?
  position   Int
  addedAt    DateTime @default(now())

  playlist Playlist @relation(fields: [playlistId], references: [id], onDelete: Cascade)
  track    Track    @relation(fields: [trackId], references: [id], onDelete: Cascade)
  addedBy  User?    @relation("EntryAddedBy", fields: [addedById], references: [id], onDelete: SetNull)

  @@index([playlistId, position])
}

model PlaylistCollaborator {
  playlistId String
  userId     String
  role       CollabRole
  status     InviteStatus @default(PENDING)
  invitedAt  DateTime     @default(now())

  playlist Playlist @relation(fields: [playlistId], references: [id], onDelete: Cascade)
  user     User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([playlistId, userId])
  @@index([userId, status])
}

model Play {
  id          String   @id @default(uuid())
  trackId     String
  userId      String?
  listenerKey String
  listenedSec Int
  playedAt    DateTime @default(now())

  track Track @relation(fields: [trackId], references: [id], onDelete: Cascade)
  user  User? @relation(fields: [userId], references: [id], onDelete: SetNull)

  @@index([trackId, playedAt])
  @@index([userId, playedAt])
  @@index([listenerKey, trackId, playedAt])
}

model TrackDailyStat {
  trackId         String
  date            DateTime @db.Date
  plays           Int      @default(0)
  uniqueListeners Int      @default(0)
  track           Track    @relation(fields: [trackId], references: [id], onDelete: Cascade)

  @@id([trackId, date])
  @@index([date])
}

model TrackLike {
  userId    String
  trackId   String
  createdAt DateTime @default(now())
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  track     Track    @relation(fields: [trackId], references: [id], onDelete: Cascade)

  @@id([userId, trackId])
  @@index([trackId, createdAt])
}

model AlbumSave {
  userId    String
  albumId   String
  createdAt DateTime @default(now())
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  album     Album    @relation(fields: [albumId], references: [id], onDelete: Cascade)

  @@id([userId, albumId])
}

model Follow {
  userId    String
  artistId  String
  createdAt DateTime      @default(now())
  user      User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  artist    ArtistProfile @relation(fields: [artistId], references: [id], onDelete: Cascade)

  @@id([userId, artistId])
  @@index([artistId, createdAt])
}

model Report {
  id             String       @id @default(uuid())
  reporterId     String
  targetType     ReportTarget
  targetId       String
  reason         ReportReason
  details        String?
  status         ReportStatus @default(OPEN)
  resolverId     String?
  resolutionNote String?
  createdAt      DateTime     @default(now())
  resolvedAt     DateTime?

  reporter User  @relation("Reporter", fields: [reporterId], references: [id], onDelete: Cascade)
  resolver User? @relation("Resolver", fields: [resolverId], references: [id], onDelete: SetNull)

  @@index([status, createdAt])
}

model FileAsset {
  id           String   @id @default(uuid())
  ownerId      String
  kind         FileKind
  originalName String
  storedPath   String   @unique
  mimeType     String
  sizeBytes    Int
  createdAt    DateTime @default(now())

  owner         User      @relation("FileOwner", fields: [ownerId], references: [id], onDelete: Cascade)
  albumCover    Album?    @relation("AlbumCover")
  trackAudio    Track?    @relation("TrackAudio")
  playlistCover Playlist? @relation("PlaylistCover")
  userAvatar    User?     @relation("UserAvatar")

  @@index([ownerId])
}

model CodeCounter {
  year  Int @id
  value Int @default(0)
}
```

Notes:
- Emails and usernames are stored **lowercase**; always lowercase before lookup.
- Sizes are `Int` (not `BigInt`, which `JSON.stringify` cannot serialise). 500 MB fits.
- `PlaylistTrack.position` is indexed but **not unique**, so renumbering never hits constraint collisions.
- Deleting an Album or Track does **not** delete its `FileAsset` (the foreign key is on the Album/Track side). Services delete file assets and disk files explicitly and adjust storage.

## 4. Steps

Each step lists scope, rules, tests and gate. "Gate" commands run from `backend/`. Every gate also includes `pnpm lint` (0 errors; warnings allowed) and `pnpm build`.

### B0. Scaffold and infrastructure (Day 1, ~1.5 h)

Scope:
- Run section 1.1; write every file in section 1.2; write `prisma/schema.prisma` (section 3).
- `docker compose up -d` from the repo root; wait for the Postgres health check.
- `cp .env.example .env`; `pnpm prisma migrate dev --name init`.
- `PrismaModule` (global) with `PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy` (`$connect` / `$disconnect`).
- Write sections 2.1-2.5 and 2.8-2.10; `src/common/constants/genres.ts`; `src/config/env.validation.ts`; `AppModule` per 2.3 (guards are wired in B1; in B0 omit the `JwtAuthGuard`/`RolesGuard` providers).
- `HealthModule`: `GET /api/health` -> `{ status: 'ok' }` (mark it `@Public()` in B1, when the decorator exists).
- Delete the generated `AppController`/`AppService`.
- `test/setup-env.ts`, `test/fixtures/make-fixtures.ts` (2.13), `test/utils/app.ts` (2.14, without `createUser` until B2).
- `test/health.e2e-spec.ts`: health 200 with body; unknown route 404 with the error shape; response has `x-content-type-options` header (helmet); request with `Origin: http://localhost:3000` gets `access-control-allow-origin`.

Gate:
```bash
docker compose ps            # postgres healthy, mailpit up
pnpm build && pnpm lint && pnpm test:e2e
pnpm start:dev               # then open http://localhost:3000/api/health and http://localhost:3000/api/docs
```

### B1. Common building blocks (Day 1, ~45 min)

Scope:
- `@Public()`, `@Roles()`, `@CurrentUser()` decorators; `JwtAuthGuard` (2.6); `RolesGuard`; register all three `APP_GUARD`s in order (2.3). Mark health `@Public()`.
- `src/common/files/detect-file-type.ts` (2.7).
- `FilesModule`:
  - `StorageService`: on module init `mkdir -p` `<UPLOAD_DIR>/audio` and `<UPLOAD_DIR>/images`. `write(kind: 'audio' | 'images', ext, buffer) -> storedPath` (`audio/<randomUUID>.<ext>` or `images/<randomUUID>.webp`), `remove(storedPath)` (ignore ENOENT), `absolute(storedPath)`. Use `crypto.randomUUID()`.
  - `MediaService`:
    - `processImage(buffer, { size, minSize? })`: require detected type in `IMAGE_TYPES` (else 400 `Unsupported image type`); `sharp(buffer).metadata()`; if `minSize` given, require width and height at least `minSize` and ratio 0.9-1.1 (else 400 with a clear message); output `sharp(buffer).rotate().resize(size, size, { fit: 'cover' }).webp({ quality: 85 }).toBuffer()`. Any sharp error -> 400 `Invalid image`.
    - `probeAudio(buffer)`: require detected type in `AUDIO_TYPES` (else 400 `Unsupported audio type`); `parseBuffer(buffer, AUDIO_MIME[type])` from `music-metadata`; duration rounded to whole seconds; require 5-1,200 s (else 400); parser error -> 400 `Invalid audio file`. Returns `{ ext: type, mime, durationSec }`.
  - `QuotaService`:
    - `reserve(tx, artistId, bytes)`: `tx.artistProfile.updateMany({ where: { id: artistId, storageUsedBytes: { lte: quota - bytes } }, data: { storageUsedBytes: { increment: bytes } } })`; read the quota first; if `count === 0` throw `PayloadTooLargeException('Storage quota exceeded: <remaining> bytes remaining')`.
    - `release(tx, artistId, bytes)`: decrement, never below 0.
    - `afterChange(artistId)`: if usage at least 90% and `quotaWarnedAt` is null, set it and emit `storage.threshold_crossed`; if below 90% and set, clear it.
- `src/common/mappers/urls.ts`: `imageUrl(asset?: { storedPath: string } | null) => asset ? '/uploads/' + asset.storedPath : null`.

Tests: none new beyond B0 (guards are exercised in B2). Unit-level confidence comes from B3's upload tests.

Gate: `pnpm build && pnpm lint && pnpm test:e2e`

### B2. Auth and account basics (Day 1, ~2 h) - US-01

Scope (`AuthModule`, part of `UsersModule`):
- DTOs: `RegisterDto` (email `@IsEmail` lowercased; username `@Matches(/^[a-zA-Z0-9_]{3,20}$/)` lowercased; displayName 1-50; password `@IsStrongPassword({ minLength: 8, minLowercase: 1, minUppercase: 1, minNumbers: 1, minSymbols: 1 })` + `@MaxLength(64)`; artistName optional 2-60).
- Passwords: `hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 })` and `verify(hash, password)` from `@node-rs/argon2`.
- Register: check email, username, and artist name for conflicts first (409 with the field name in the message); create user (+ `ArtistProfile` with unique slug and role `ARTIST` when `artistName` given) in one transaction; create a VERIFY_EMAIL token; emit `auth.verify_email`; return 201 `{ user: Me }`.
- Tokens: raw value `randomBytes(32 or 64).toString('base64url')`; stored as `createHash('sha256').update(raw).digest('hex')`. Verify-email TTL 24 h, reset 1 h, refresh `REFRESH_TTL_DAYS`. Email links: `${APP_URL}/verify-email?token=<raw>` and `${APP_URL}/reset-password?token=<raw>`.
- Login, exactly:
  1. Find by lowercase email. None -> 401 `Invalid email or password`.
  2. `lockedUntil > now` -> 429 `Too many failed attempts. Try again later.` (`new HttpException(msg, 429)`).
  3. Wrong password: `count = lastFailedLoginAt within 15 min ? failedLoginCount + 1 : 1`; save count, `lastFailedLoginAt = now`, `lockedUntil = count >= 5 ? now + 15 min : null`; respond 429 if `count >= 5`, else 401.
  4. Suspended -> 403 `Account suspended`.
  5. Reset counters, create refresh token (new `familyId = randomUUID()`), sign access token `{ sub }` with `JWT_ACCESS_SECRET`, `expiresIn: Number(JWT_ACCESS_TTL_SEC)` (a number, never a string). Set the cookie and return 200 `{ accessToken, user: Me }`.
- Cookie: `res.cookie('ritmo_rt', raw, { httpOnly: true, sameSite: 'strict', secure: COOKIE_SECURE === 'true', path: '/api/auth', maxAge: days * 86_400_000 })`. Controllers use `@Res({ passthrough: true })`.
- Refresh (in one interactive transaction): no cookie -> 401. Unknown hash -> 401. `revokedAt` set -> revoke every token with that `familyId`, 401 `Refresh token reuse detected`. Expired -> 401. User suspended -> 401. Else revoke it, create the next token in the same family, set `replacedById`, set the new cookie, return 200 `{ accessToken, user }`.
- Logout: revoke the cookie's token if found; `res.clearCookie('ritmo_rt', { path: '/api/auth' })`; 204.
- `GET /auth/me`, `POST /auth/verify-email` (token unknown, used or expired -> 400; sets `emailVerifiedAt`, marks token used), `POST /auth/resend-verification` (409 if verified; 202), `POST /auth/forgot-password` (202 always; only emits when the user exists), `POST /auth/reset-password` (validate token and new strong password; update hash; revoke all refresh tokens; reset lockout; 200).
- Non-creating POSTs use `@HttpCode(200)` (login, refresh, verify, reset), `@HttpCode(202)` (resend, forgot), `@HttpCode(204)` (logout).
- Login and forgot-password: `@Throttle({ default: { limit: 10, ttl: 60_000 } })`.
- `users.mapper.ts`: `toMe(user & { artist, avatar })` and `toUserRef(...)` exactly as `ARCHITECTURE.md` section 8.
- Events (`src/common/events.ts` exports names and payload types): `auth.verify_email { email, displayName, token }`, `auth.password_reset { email, displayName, token }`. Emit with `await this.events.emitAsync(...)`. Listeners come in B10; nothing breaks if no listener exists.
- Add `createUser` to `test/utils/app.ts` (2.14).

Tests `test/auth.e2e-spec.ts`:
- register 201 (no `passwordHash` anywhere in the body); weak password 400 with messages array; bad email 400; unknown field 400; duplicate email 409; duplicate username (different case) 409; register with artist name creates role ARTIST.
- login 200 sets `ritmo_rt` cookie with `HttpOnly`, `SameSite=Strict`, `Path=/api/auth`; wrong password 401; unknown email 401.
- 4 wrong passwords -> 401 each, 5th -> 429, then correct password -> 429.
- suspended user (set `suspendedAt` via prisma) login -> 403; existing access token of a user suspended afterwards -> 403 on `/auth/me`.
- `/auth/me` without token 401; with garbage token 401; with valid token 200.
- refresh with cookie 200 and a different cookie value; reuse of the first cookie 401 and then the second cookie also 401 (family revoked); refresh with no cookie 401; refresh still works when an expired/garbage `Authorization` header is sent.
- logout 204 then refresh with that cookie 401.
- verify-email: mail listeners only arrive in B10, so capture the event instead. In `beforeAll`, get `EventEmitter2` from the app and push every `auth.verify_email` and `auth.password_reset` payload into an array; take the raw token from there. Verify 200 sets `emailVerified: true` on `/auth/me`; reusing the token 400; unknown token 400.
- forgot-password for unknown email 202 and no event; known email 202 and event; reset with captured token 200; old password login 401; new password 200; previous refresh cookie 401.

Gate: `pnpm build && pnpm lint && pnpm test:e2e`

### B3. Catalogue and uploads (Day 1, ~2.5 h) - US-02, US-11, part of US-12

Scope (`CatalogModule`):
- Album DTO: title 1-120; type enum; genreId int (must exist, else 400 `Unknown genre`); releaseDate `@Matches(/^\d{4}-\d{2}-\d{2}$/)` and a real date; description max 2000; cassetteColor `@Matches(/^#[0-9A-Fa-f]{6}$/)`, stored uppercase; cassetteStyle enum. Default colour when omitted: SINGLE `#E4572E`, EP `#2E86AB`, ALBUM `#F2C14E`.
- `POST /albums` (`@Roles('ARTIST')`): unique slug per artist from title; status DRAFT; status log row `fromStatus: null, toStatus: DRAFT`.
- Ownership helper `getOwnedAlbum(user, albumId)`: missing or `deletedAt` set -> 404; not owner -> 403 (owner = `album.artistId === user.artistId`). Admins use the admin endpoints, not these.
- Read rules (`GET /albums/:id`, `GET /tracks/:id`): owner or admin sees any non-deleted album (with `status`, `rightsConfirmedAt`, `deletedAt`, hidden tracks with `hidden`/`hasAudio`); everyone else only publicly visible albums and visible tracks, else 404. `saved` is a boolean for logged-in users, null otherwise.
- PATCH and DELETE follow the edit-rules table in `PRODUCT_SPEC.md` US-07 exactly (409 message names the status, for example `Album is PENDING_REVIEW; this change is not allowed`).
- Hard delete (DRAFT, REJECTED): collect file assets (cover + track audio), delete the album (cascades tracks), delete the file assets, release quota, then remove the files from disk after the transaction. TAKEN_DOWN: set `deletedAt` only.
- Uploads use `FileInterceptor('file', { limits: { fileSize: LIMITS.x } })` or `FilesInterceptor('files', 10, { limits: { fileSize: LIMITS.audio } })` with Multer's default memory storage. Missing file -> 400 `File is required`. Size overflow is converted by Nest to 413 automatically; more than 10 files -> 400.
- Upload transaction pattern (use for every upload):
  1. Validate and process the buffer (MediaService). 
  2. Write the file to disk (StorageService) and remember `storedPath`.
  3. `prisma.$transaction(async (tx) => { quota.reserve(...) (artist uploads only); create FileAsset; link it; release old asset's quota and delete old FileAsset row if replacing })`.
  4. On any error: `storage.remove(storedPath)` then rethrow. After success: remove the replaced file from disk; call `quota.afterChange`.
- Cover: DRAFT only; `processImage(buf, { size: 640, minSize: 500 })`; kind COVER; counts toward quota.
- Single track: multipart fields `title` (1-120), `explicit` (boolean transform), `lyrics` (max 10,000). DRAFT only. Probe audio, then in the transaction: reserve quota, FileAsset AUDIO, catalogue code (2.11), `trackNumber = (max existing) + 1`, create the Track. Return `TrackSummary` (201).
- Bulk: each file becomes a track with title from the original name (strip extension, `_`/`-` to spaces, trim, `cleanText`, max 120, fallback `Untitled`). Process files one at a time; if one fails, earlier ones stay created and the error is returned (document this behaviour in Swagger). Return the created list (201).
- `PATCH /tracks/:id`: fields per edit rules. `featuredArtistIds`: array of artist profile ids (max 5, must exist, not the album's own artist; else 400); replace the set. Changing `trackNumber` to a taken number -> 409 (P2002 via the filter).
- `PUT /tracks/:id/audio`: DRAFT only; replaces audio and duration.
- `PATCH /tracks/:id/visibility { hidden }`.
- `DELETE /tracks/:id`: DRAFT only; delete track, asset, file; release quota.
- `GET /me/albums?status=` for artists, newest first, includes `status`.
- `GET /genres`, `GET /artists/:slug` (`ArtistDetail`: published albums newest first, top 5 tracks by playCount, `following` boolean or null).
- `POST /me/artist-profile { artistName }`: listener only (artist -> 409 `Already an artist`); creates profile with unique slug; sets role ARTIST; returns `Me` (201). The guard reads role from the database, so the current access token keeps working.
- `PATCH /me` (displayName, bio max 300, emailPrefs `{ newReleases?, weeklyReport? }` merged into existing JSON); `POST /me/avatar` (`processImage(buf, { size: 256 })`, kind AVATAR, no quota, replaces old avatar).
- `catalog.mapper.ts`: `toAlbumSummary`, `toAlbumDetail`, `toTrackSummary`, `toTrackDetail`, `toArtistSummary`, `toArtistDetail`. Define Prisma `include` constants next to each mapper so every query loads exactly what the mapper needs. `releaseDate` -> `toDateKey(date)`. `trackCount`/`totalDurationSec` count only tracks the viewer may see.
- Visibility helpers (`src/catalog/visibility.ts`):
  ```ts
  export const publicAlbumWhere = { status: 'PUBLISHED', publishedAt: { not: null }, deletedAt: null } satisfies Prisma.AlbumWhereInput;
  export const publicTrackWhere = { hidden: false, audioId: { not: null }, album: publicAlbumWhere } satisfies Prisma.TrackWhereInput;
  ```

Tests `test/catalog.e2e-spec.ts`:
- artist creates album 201 (DRAFT, default colour per type, slug); listener 403; anonymous 401; missing title 400; bad colour 400; unknown genre 400; second album with the same title gets slug `-2`.
- owner GET draft 200 with `status`; other user GET draft 404; anonymous GET draft 404; random UUID 404; non-UUID 400.
- PATCH as owner 200; as another artist 403; DELETE draft 204 and files gone from disk; `POST /me/artist-profile` turns a listener into an artist who can then create an album.

Tests `test/uploads.e2e-spec.ts` (use 2.13 fixtures):
- cover 600x600 PNG 201 with `coverUrl` and the file exists under `UPLOAD_DIR/images`; `GET coverUrl` returns 200 `image/webp`; cover without auth 401; text file as cover 400; 200x200 PNG 400; 1000x500 PNG 400; 6 MB buffer 413.
- track 6 s WAV 201 with `durationSec: 6`, code matching `/^RTM-\d{4}-\d{6}$/`, `trackNumber: 1`; a second track gets `trackNumber: 2` and the next code; fake MP3 400; 3 s WAV 400 (too short); 21 MB buffer 413; storage quota: set `storageQuotaBytes` to 100,000 via prisma, upload a 640 KB WAV -> 413 and no new file on disk and `storageUsedBytes` unchanged.
- bulk upload of 3 WAVs 201 with 3 tracks titled from file names; 11 files 400.
- replace audio 200 and old file removed; delete track 204 and storage decreases.
- avatar upload 201 and `Me.avatarUrl` set.
- no response anywhere contains `storedPath`.

Gate: `pnpm build && pnpm lint && pnpm test:e2e`

### B4. Release workflow and review (Day 1, ~1.5 h) - US-07, US-08 (review part)

Scope (`ReleasesModule`):
- One transition function:
  ```ts
  const ALLOWED: Record<string, { to: ReleaseStatus; actor: 'OWNER' | 'ADMIN' }[]> = {
    DRAFT: [{ to: 'PENDING_REVIEW', actor: 'OWNER' }],
    PENDING_REVIEW: [{ to: 'PUBLISHED', actor: 'ADMIN' }, { to: 'REJECTED', actor: 'ADMIN' }],
    REJECTED: [{ to: 'DRAFT', actor: 'OWNER' }],
    PUBLISHED: [{ to: 'TAKEN_DOWN', actor: 'OWNER' }, { to: 'TAKEN_DOWN', actor: 'ADMIN' }],
    TAKEN_DOWN: [],
  };
  ```
  `transition(albumId, to, actor, reason?)` checks the table (409 `Cannot move album from X to Y`), updates status and related fields, writes `ReleaseStatusLog`, and emits `release.status_changed { albumId, from, to, reason, actorId }` after the transaction.
- Submit: owner; body `{ confirmRights: true }` (`@Equals(true)`). Before transitioning, collect problems: `Email not verified` -> this one alone is 403; otherwise `Cover image is missing`, `Album has no tracks`, `Track "<title>" has no audio` -> 422 `UnprocessableEntityException({ message: problems })`. Sets `rightsConfirmedAt`, `submittedAt`; emits `release.submitted { albumId }`.
- Reopen (REJECTED -> DRAFT), unpublish (PUBLISHED -> TAKEN_DOWN, owner) as listed in `ARCHITECTURE.md` 7.3.
- Approve: if `releaseDate <= today (Jakarta)` set `publishedAt = now` and emit `release.published { albumId }`; otherwise leave `publishedAt` null (scheduled).
- Reject and takedown: `reason` 10-500 chars (`cleanText`).
- `GET /albums/:id/status-log` for owner or admin; oldest first.
- `GET /admin/releases`: default `status=PENDING_REVIEW`, ordered by `submittedAt` ascending; filters `genreId`, `from`/`to` on `submittedAt` (Jakarta day keys).
- Create `JobsModule` (`src/jobs/`) and its first job, `ReleasePublisherJob` (`src/jobs/release-publisher.job.ts`): `@Cron('0 0 * * *', { timeZone: 'Asia/Jakarta', name: 'release-publisher' })` calls `run(now = new Date())`, which sets `publishedAt` for `status = PUBLISHED, publishedAt = null, deletedAt = null, releaseDate <= today` and emits `release.published` for each. Returns the number published.
- `test/utils/factories.ts`: `createPublishedAlbum(ctx, artist, admin, { tracks = 2, seconds = 40, releaseDate = today })` using the real API (create, cover, tracks, submit, approve). Returns `{ album, tracks }`.

Tests `test/releases.e2e-spec.ts`:
- submit complete album 200 -> PENDING_REVIEW and `release.submitted` emitted; submit without `confirmRights` 400; unverified artist 403; no cover and no tracks 422 listing both messages.
- adding a track while pending 409; PATCH genre while pending 409; PATCH title while published 200.
- artist calls approve 403; listener calls admin queue 403; admin queue lists the pending album.
- approve 200 -> PUBLISHED with `publishedAt`; anonymous GET now 200; reject without reason 400; reject with reason 200; reopen 200 -> DRAFT; unpublish 200 -> TAKEN_DOWN and anonymous GET 404; takedown by admin with reason 200.
- illegal transitions (approve a DRAFT, reopen a PUBLISHED) 409.
- future release date: approve keeps `publishedAt` null and anonymous GET 404; `ReleasePublisherJob.run()` with a `now` on that date (or move `releaseDate` back via prisma) publishes it.
- status log has every transition in order with actor.
- DELETE published 409; DELETE taken-down album 204 and it disappears from `/me/albums`.

Gate: `pnpm build && pnpm lint && pnpm test:e2e`

### B5. Streaming and play counting (Day 1, ~1.5 h) - US-04

Scope (`StreamModule`):
- `GET /tracks/:id/stream-url` (`@Public`): load the track with album. Rules: track without audio -> 404; anonymous and publicly visible -> preview URL; logged in and (publicly visible, or owner, or admin) -> token URL; anything else -> 404. Token URL: sign `{ sub: user.id, tid: track.id }` with `JWT_STREAM_SECRET`, `expiresIn: Number(STREAM_TOKEN_TTL_SEC)`; return `{ url: '/api/tracks/<id>/stream?token=<jwt>', previewOnly: false, expiresAt }`. Anonymous -> `{ url: '/api/tracks/<id>/stream', previewOnly: true, expiresAt: null }`.
- `GET /tracks/:id/stream` (`@Public`), using `@Res()`:
  1. If `token` query present: verify with `JWT_STREAM_SECRET`; invalid, expired or `tid !== id` -> 401. Load that user (missing or suspended -> 401).
  2. Load track with album and audio asset. Allowed if publicly visible, or the token user is owner or admin. Otherwise 404. No audio -> 404.
  3. `size = fs.stat(abs).size`. Guest (no valid token) and `durationSec > 30` -> `effective = Math.floor(size * 30 / durationSec)`, else `effective = size`.
  4. `parseRange(req.headers.range, effective)` (2.12). `'invalid'` -> `res.status(416).set('Content-Range', 'bytes */' + effective).end()`. `null` -> 200 with `Content-Length: effective`, stream bytes `0..effective-1`. Range -> 206 with `Content-Range: bytes start-end/effective`, `Content-Length`, stream `{ start, end }`.
  5. Always set `Accept-Ranges: bytes`, `Content-Type` from the asset, `Cache-Control: private, no-store`. Pipe `createReadStream(abs, { start, end })` into `res`; on stream error destroy the response.
- `POST /tracks/:id/plays { listenedSec }` (`@Public`; `listenedSec` int 0-7200), `@HttpCode(200)`:
  1. Track must exist; if not publicly visible: owner/admin -> `{ counted: false }`, others -> 404.
  2. `listenedSec > durationSec + 2` -> 400.
  3. `threshold = Math.min(30, durationSec)`; below -> `{ counted: false }`.
  4. `listenerKey = user ? 'u:' + user.id : 'g:' + sha256(req.ip + JWT_STREAM_SECRET + todayKey).slice(0, 32)`.
  5. A play by the same `listenerKey` and track with `playedAt >= now - 30 s` -> `{ counted: false }`.
  6. Interactive transaction: `firstToday` = no play by this key for this track since `jakartaDayStartUtc(todayKey)`; create `Play`; increment `Track.playCount`; upsert `TrackDailyStat` on `trackId_date` (`plays +1`, `uniqueListeners +(firstToday ? 1 : 0)`). Return `{ counted: true }`.
- Request logging must never print the `token` query (Nest's default logger does not log URLs; do not add request logging that does).

Tests `test/stream.e2e-spec.ts` (album from `createPublishedAlbum`, 40 s tracks):
- stream-url anonymous -> `previewOnly: true`; logged in -> `previewOnly: false` with a token URL.
- logged-in stream with `Range: bytes=0-99` -> 206, `Content-Range: bytes 0-99/<size>`, body length 100; without Range -> 200 with full length; `Range: bytes=999999999-` -> 416; invalid token -> 401; token for another track -> 401.
- guest stream without Range -> 200 with length `floor(size*30/40)`; guest range beyond the cap -> 416.
- hidden track: stream 404 for guest; owner with token 200.
- draft track: guest stream-url 404; owner stream-url 200 and streams.
- plays: 29 s -> counted false; 30 s -> counted true, `playCount` 1, `TrackDailyStat` plays 1 and uniqueListeners 1; immediate repeat -> counted false; after moving the first play's `playedAt` back 60 s via prisma, another report -> counted true and uniqueListeners still 1; `listenedSec` 100 on a 40 s track -> 400; another user -> uniqueListeners 2.

Gate: `pnpm build && pnpm lint && pnpm test:e2e`

### B6. Search and browse (Day 2, ~1.5 h) - US-03

Scope (`SearchModule`):
- `SearchQueryDto` extends pagination: `q` optional, trimmed, 1-100; `type` enum default `all`; `genreId` int array (2.10 transform); `yearFrom`/`yearTo` 1900 to current year with `yearFrom <= yearTo` (400 otherwise, checked in the service); `minDuration`/`maxDuration` 0-7200 with min <= max; `explicit` boolean (`true` only explicit, `false` only non-explicit, absent all); `albumType` enum; `sort` string validated per type in the service (400 on a sort that does not apply); `order` `asc|desc`.
- Tracks: start from `publicTrackWhere`; merge album conditions into one `album` object (genre, type, releaseDate range `YYYY-01-01` to `YYYY-12-31`) together with `publicAlbumWhere`; `title contains q, mode insensitive`. Sorts: popularity -> `[{ playCount: order ?? 'desc' }, { id: 'asc' }]`, newest -> `[{ album: { releaseDate: order ?? 'desc' } }, { id: 'asc' }]`, title -> `[{ title: order ?? 'asc' }, { id: 'asc' }]`, duration -> `[{ durationSec: order ?? 'asc' }, { id: 'asc' }]`.
- Albums: `publicAlbumWhere` + title, genre, type, year; sorts newest, title, popularity (`{ saves: { _count: 'desc' } }`).
- Artists: `artistName contains q`; sorts followers (`{ followers: { _count: 'desc' } }`), name.
- Playlists: `visibility: 'PUBLIC'` + title; sorts newest (`updatedAt`), title.
- `type=all`: run the four queries with `take: 5` and default sorts; return `SearchAll` (no `meta`).
- `GET /browse/new-releases`: public albums ordered by `publishedAt desc`, paginated.
- `GET /browse/trending?limit`: `trackDailyStat.groupBy({ by: ['trackId'], where: { date: { gte: dateKeyToDate(addDays(today, -6)) } }, _sum: { plays: true }, orderBy: { _sum: { plays: 'desc' } }, take: limit * 2 })`, then load those tracks with `publicTrackWhere`, keep order, slice to `limit`.

Tests `test/search.e2e-spec.ts`: seed via prisma directly for speed (artist, 2-3 published albums with different genres, years, types, tracks with different durations, explicit flags, playCounts; one draft album; one hidden track; one public and one private playlist). Cases: case-insensitive title match; drafts and hidden tracks never returned; genre filter with two ids; year range; `yearFrom > yearTo` 400; duration range; `explicit=false`; `albumType=SINGLE`; each sort order verified; pagination page 2 `meta` correct; `limit=51` 400; `type=all` shape; artists search; playlists search excludes private; new releases order; trending after inserting `TrackDailyStat` rows.

Gate: `pnpm build && pnpm lint && pnpm test:e2e`

### B7. Playlists and collaboration (Day 2, ~2 h) - US-05, US-06

Scope (`PlaylistsModule`):
- Access resolver `getAccess(playlistId, user)` -> `{ playlist, myRole: 'OWNER' | 'EDITOR' | 'VIEWER' | null }`. Role comes from owner or an ACCEPTED collaborator row. Readable when `myRole` is set or visibility is PUBLIC/UNLISTED; otherwise 404. Helpers `requireOwner` (403) and `requireEditor` (owner or editor, 403).
- Create: title 1-100, description max 500, visibility (default PRIVATE), cassetteColor hex (default `#2E86AB`), allowDuplicates. PUBLIC while unverified -> 403 `Verify your email to publish playlists` (also on PATCH).
- Add track: track must match `publicTrackWhere` (else 404 `Track not found`); duplicate without `allowDuplicates` -> 409; 500 entries -> 422; position = current count; `addedById` = user. Returns `PlaylistDetail` 201.
- Remove entry: entry must belong to the playlist (404); delete, then renumber the rest 0..n-1 with `prisma.$transaction([...updates])`.
- Order: `PUT /playlists/:id/tracks/order { entryIds }`: must be exactly the current entry ids (same length, same set, no duplicates), else 400; write positions 0..n-1 with one array `$transaction`.
- Cover: owner; `processImage(buf, { size: 640 })`, kind PLAYLIST_COVER; no quota; replaces old.
- Delete: owner; delete cover asset and file.
- Collaborators: invite by username (404 unknown user; inviting self or an existing collaborator 409; more than 20 -> 422); status PENDING; emit `playlist.invited { playlistId, inviteeId, inviterId, role }`. PATCH role (owner). DELETE (owner, or the collaborator removing themselves; others 403). `GET /me/invites` lists PENDING. Accept -> ACCEPTED (200 `PlaylistSummary`); decline -> DECLINED (204). No pending invite -> 404.
- `GET /me/playlists?scope=owned|shared|all` (default all): owned + playlists where I am an ACCEPTED collaborator; `updatedAt desc`.
- Mapper: entries ordered by `position`, `available` = track matches public visibility; collaborators list filtered per `ARCHITECTURE.md` section 8; `trackCount` and `totalDurationSec` over all entries.

Tests `test/playlists.e2e-spec.ts`: create 201 (PRIVATE default); unverified PUBLIC 403; add two tracks 201 and `totalDurationSec` correct; duplicate 409; with `allowDuplicates` 201; draft track 404; reorder 200 and persisted on GET; reorder with a missing id 400; remove entry renumbers positions; private playlist as stranger 404; unlisted as stranger 200 with `myRole: null`; stranger adds a track to a public playlist 403; invite editor 201 and event emitted; pending invitee still gets 404 on a private playlist; accept 200; editor adds 201; editor PATCH title 403; viewer adds 403; viewer leaves 204; owner removes editor 204; invite unknown username 404; owner deletes 204 and a following GET 404; entry becomes `available: false` after its track is hidden.

Gate: `pnpm build && pnpm lint && pnpm test:e2e`

### B8. Library, account deletion, reports, user admin (Day 2, ~1.5 h) - US-08, US-09, US-12

Scope:
- `LibraryModule`: PUT/DELETE likes, saves, follows. PUT requires the target to be publicly visible (track/album) or to exist (artist) else 404; following yourself 409. Use `upsert` / `deleteMany`; always 204. List endpoints paginated newest first. `GET /me/likes/tracks/check?ids=` (comma-separated, max 100 UUIDs, else 400) -> `{ likedIds }`.
- `GET /me/history`: plays of this user newest first, filters `from`/`to` (Jakarta day keys, inclusive) and `genreId` (via `track.album.genreId`).
- `GET /me/stats/top`: plays of the last 30 days grouped by track (`play.groupBy`), top 5 tracks; artists aggregated in code from the same groups, top 5.
- `DELETE /me { password }`: wrong password 403. In one transaction: collect all owned file assets; anonymise plays (`updateMany({ where: { userId }, data: { userId: null, listenerKey: 'deleted:' + randomUUID() } })`, same random value for all rows of this user); delete albums owned via the artist profile (cascade tracks); delete file asset rows; delete the user (cascade). After commit remove files from disk. 204.
- `AdminModule`:
  - `POST /reports`: target must exist (404); details max 1000; 201.
  - `GET /admin/reports` filters; `PATCH /admin/reports/:id { status: DISMISSED | ACTION_TAKEN, note? }`; already resolved 409; sets `resolverId`, `resolvedAt`.
  - `GET /admin/users?q=` (matches username or email, insensitive), `role`, `suspended` boolean.
  - `PATCH /admin/users/:id { suspended }`: self 409; suspend sets `suspendedAt` and revokes all refresh tokens; unsuspend clears it.
  - `GET /admin/stats`: `PlatformStats`, filling zero for every enum value.

Tests `test/library.e2e-spec.ts`: like twice still 204 and one row; unlike 204; like a draft track 404; list paginated; check endpoint; save and follow; follow self 409; history with date and genre filters (insert plays via prisma with chosen `playedAt`); top stats order; account deletion: wrong password 403, success 204, then login 401, the artist's `playCount` and `TrackDailyStat` unchanged and the plays now have `userId: null`.

Tests `test/admin.e2e-spec.ts`: report a track 201; report unknown target 404; listener lists reports 403; admin resolves 200; resolve again 409; suspend user 200 then that user's `/auth/me` 403 and refresh 401; suspend self 409; unsuspend 200 and login works; stats shape with zero-filled keys.

Gate: `pnpm build && pnpm lint && pnpm test:e2e`

### B9. Analytics (Day 2, ~1.5 h) - US-10

Scope (`AnalyticsModule`, `@Roles('ARTIST', 'ADMIN')`):
- Resolve the artist: artist -> own profile (if `artistId` query given and not own -> 403); admin -> `artistId` required (400) and must exist (404).
- Period windows (Jakarta day keys): `day` = [today, today]; `week` = [today-6, today]; `month` = [today-29, today]; previous window = same length immediately before.
- KPIs per window:
  - plays: `trackDailyStat.aggregate({ where: { track: { album: { artistId } }, date: { gte, lte } }, _sum: { plays: true } })`.
  - uniqueListeners: `play.groupBy({ by: ['listenerKey'], where: { track: { album: { artistId } }, playedAt: { gte: jakartaDayStartUtc(from), lt: jakartaDayStartUtc(addDays(to, 1)) } } }).length`.
  - newFollowers: `follow.count` with `createdAt` in the window.
  - newLikes: `trackLike.count` where `track.album.artistId` and `createdAt` in the window.
  - `changePct = previous === 0 ? null : Math.round(((value - previous) / previous) * 1000) / 10`.
- Totals: followers count, sum of `playCount` over the artist's tracks, count of publicly visible albums. Storage from the profile; `usedPct` rounded to one decimal.
- `/plays?from&to` (default `today-29..today`; `from <= to`, max 366 days, else 400): `groupBy({ by: ['date'], _sum: { plays: true } })`, filled with zeros for every day via `daysBetweenInclusive`.
- `/followers`: follows in range bucketed by `jakartaDateKey(createdAt)`, zero-filled.
- `/top-tracks`: `trackDailyStat.groupBy({ by: ['trackId'], where, _sum: { plays: true }, orderBy: { _sum: { plays: 'desc' } }, take: limit })` then load tracks (any visibility, since it is the owner's view), keep order.
- `/status-breakdown`: `album.groupBy({ by: ['status'], where: { artistId, deletedAt: null }, _count: true })`, zero-filled for all statuses.
- `/alerts`: STORAGE (`usedPct >= 90`, severity `critical` at 100); PLAY_DROP per track (previous 7 days >= 10 and last 7 days < half) severity `warning`; REJECTED for each album with a REJECTED log entry in the last 30 days that is still REJECTED, severity `warning`.

Tests `test/analytics.e2e-spec.ts`: build data via prisma (`TrackDailyStat` and `Play` rows on chosen dates, follows and likes with chosen `createdAt`). Verify week KPIs and `changePct`; `changePct: null` when previous is 0; plays series has 30 zero-filled points by default and correct values; `from > to` 400; range over 366 days 400; top tracks order; status breakdown zero-filled; alerts for storage (set usage to 95% via prisma), play drop, rejection; listener 403; admin without `artistId` 400; admin with `artistId` 200; artist with another artist's id 403.

Gate: `pnpm build && pnpm lint && pnpm test:e2e`

### B10. Email and scheduled jobs (Day 2, ~1 h)

Scope (`MailModule`, `JobsModule`):
- `MailService.send({ to, subject, html, text })` via a nodemailer transport `{ host: SMTP_HOST, port: Number(SMTP_PORT), secure: false }` with `from: MAIL_FROM`. It is replaced by a mock in tests.
- `src/mail/templates.ts`: one function per email E1-E9 returning `{ subject, html, text }`. Every interpolated value passes through `esc()` (escape `& < > " '`). Simple inline-styled HTML; links use `APP_URL`.
- `src/mail/mail.listeners.ts` with `@OnEvent(name)` handlers. Each handler loads what it needs, builds the template, calls `send`, and wraps everything in `try/catch` that logs and never rethrows:

| Event | Email | Recipient rule |
| --- | --- | --- |
| `auth.verify_email` | E1 | payload email |
| `auth.password_reset` | E2 | payload email |
| `release.submitted` | E3 | album's artist user |
| `release.status_changed` | E4 (when `to` is PUBLISHED, REJECTED or TAKEN_DOWN) | album's artist user, includes reason |
| `release.published` | E5 | followers with `emailPrefs.newReleases !== false`, sent in chunks of 50 with `Promise.all` |
| `playlist.invited` | E6 | invitee |
| `storage.threshold_crossed` | E7 | artist user |

- Because services `await emitAsync(...)`, the mock has been called by the time the HTTP response returns. This makes assertions deterministic.
- Jobs (each an `@Injectable()` with a public `run()` and a thin `@Cron(..., { timeZone: 'Asia/Jakarta' })` method calling it):
  - `WeeklyReportJob.run(now = new Date())`: for each artist with `weeklyReport !== false`, last 7 days plays, unique listeners, new followers, top 3 tracks, change vs previous 7 days -> E8. Returns count sent.
  - `AdminDigestJob.run()`: pending reviews and open reports -> E9 to each admin.
  - `CleanupJob.run()`: delete refresh tokens with `expiresAt < now` or revoked more than 7 days ago; delete email tokens with `expiresAt < now`. Returns counts.
  - `ReleasePublisherJob` (created in B4) lives in the same `JobsModule`.

Tests `test/mail-jobs.e2e-spec.ts`: register -> mock called with `to` = the email and text containing `verify-email?token=`; extract the token with a regex and verify 200 (this replaces B2's event capture as the end-to-end proof); forgot password -> E2; submit -> E3; approve -> E4 and E5 to a follower but not to a follower with `newReleases: false`; reject -> E4 contains the reason; invite -> E6; storage crossing 90% -> E7 once, not twice; `MailService.send` rejecting does not change the HTTP status (mock `mockRejectedValueOnce`); `WeeklyReportJob.run()` sends to artists and skips opted-out ones; `AdminDigestJob.run()` sends to admins; `CleanupJob.run()` removes expired tokens.

Gate: `pnpm build && pnpm lint && pnpm test:e2e`, then manually: `pnpm start:dev`, register through Swagger, and see the email in Mailpit at http://localhost:8025.

### B11. Developer console (Day 2, ~1.5 h)

A minimal plain HTML front end proving every user story before the React app exists. Files in `backend/public/`, served at `http://localhost:3000/` by `configureApp`:

- `index.html`, `console.css`, `console.js`, `verify-email.html`, `reset-password.html`.
- **No inline scripts and no inline event handlers** (`onclick=` etc.): helmet's CSP blocks them. Load `console.js` with `<script src="/console.js" defer></script>` and attach listeners with `addEventListener`.
- `console.js`: an `api(method, path, body?)` helper using `fetch('/api' + path, { credentials: 'same-origin' })`, adding the Bearer header from an in-memory variable, retrying once after `POST /api/auth/refresh` on 401. On load it calls refresh to restore the session.
- Sections (simple tabs), each a few forms that print the JSON response into a `<pre>`:
  1. Auth: register, login, logout, me, forgot and reset password, artist upgrade.
  2. Studio (artist): my albums, create album (with colour picker and style select), upload cover, upload track, bulk upload, submit (with rights checkbox), reopen, unpublish, status log.
  3. Admin: review queue with approve/reject buttons, reports, users with suspend toggle, stats.
  4. Browse: search form with every filter, new releases, trending, album page with track list.
  5. Player: a plain `<audio controls>`; a "Play" button on any track calls `stream-url`, sets `audio.src`, plays, and posts `/plays` after 30 s of real playback (count `timeupdate` deltas under 1.5 s so seeks do not count).
  6. Playlists: mine, create, add track by id, move up/down (builds the new order and calls `PUT .../tracks/order`), invite, invites accept/decline.
  7. Library: like/save/follow by id, lists, history, top stats.
  8. Analytics: summary period select, plays series as a simple inline SVG bar chart or a table, top tracks, alerts.
  9. Raw request: method, path, JSON body.
- `verify-email.html` and `reset-password.html` read `?token=` and call the matching endpoint (these are the targets of the email links while `APP_URL` is `:3000`).

Gate (manual, 15 minutes, with the seed from B12 or fresh accounts):
- Register, open the email in Mailpit, click the link, verify succeeds.
- As artist: create album, upload cover and track, submit. As admin: approve. As listener: search, play (seeking works), see the play counted in the artist analytics.
- Browser devtools console shows no CSP errors.

### B12. Seed, flows, coverage and hardening (Day 2, ~1.5 h)

Scope:
- `prisma/seed.ts` (run with `pnpm db:seed`; skip everything if the admin already exists):
  - Genres (same constant as tests).
  - Users (all verified): `admin@ritmo.local` (password from `SEED_ADMIN_PASSWORD`), `artist@ritmo.local` / `Artist#12345` (artist name "Pita Kaset"), `artist2@ritmo.local` / `Artist#12345` ("Reel Neighbours"), `listener@ritmo.local` / `Listener#12345`.
  - Content generated in code with the fixture helpers (import from `../test/fixtures/make-fixtures`): covers are 640x640 solid colours with the title drawn by an SVG overlay through sharp; tracks are 45-90 s sine-tone WAVs at different pitches. Write files through the same paths as `StorageService` and create `FileAsset` rows; update `storageUsedBytes`.
  - Two published albums per artist (5 tracks each, different cassette colours and styles, genres and release years), one DRAFT, one PENDING_REVIEW, one REJECTED with a status log.
  - One public mixtape by the listener with 6 tracks and the second artist as an accepted editor.
  - About 600 plays over the last 30 days from the listener and generated guest keys, using a seeded random generator (`mulberry32(42)`) so data is reproducible; `TrackDailyStat` and `playCount` computed from those same plays; a few follows, likes and saves with spread-out dates.
- `test/flows.e2e-spec.ts`:
  - Flow 1: register an artist through the API -> verify via mail mock token -> login -> create album -> cover -> two tracks -> submit -> admin approves -> listener searches and finds the track -> gets stream URL -> streams a range -> reports a 30 s play -> artist analytics summary `day` shows 1 play.
  - Flow 2: listener registers and verifies -> creates a mixtape -> adds 2 tracks -> invites a friend -> friend accepts -> friend reorders -> owner sees the new order.
- Run `pnpm test:cov`. If lines are below 80%, add tests for the least covered files shown by the report (usually error branches in services). The threshold of 70% must pass.
- Walk the checklist in `SECURITY_COMPLIANCE.md` section 7.
- `backend/README.md`: prerequisites, setup commands (section 8 below), seed accounts, URLs (API, Swagger, console, Mailpit), how to run tests and coverage.

Gate:
```bash
pnpm db:reset            # migrates and seeds the dev database
pnpm build && pnpm lint && pnpm test:cov
pnpm start:dev           # the console demo from B11 works with seed accounts
```

## 5. Definition of done (backend)

- All gates B0-B12 green; `pnpm test:cov` passes with lines at least 70% (target 80%).
- Every endpoint in `ARCHITECTURE.md` section 7 exists with the listed status codes and section 8 shapes.
- Seeded dev database demonstrates every user story through the console.
- No secrets committed; `.env.example` and `.env.test` current.

## 6. Known pitfalls (read before debugging)

| Symptom | Cause | Fix built into this plan |
| --- | --- | --- |
| `Cannot use import statement outside a module` in Jest | ESM-only dependency | Only CJS deps; `music-metadata@7.14.0`; own signature check instead of `file-type` |
| Prisma client missing or `sharp` fails to load after install | pnpm 10 skipped build scripts | `onlyBuiltDependencies` + `postinstall: prisma generate`; run `pnpm approve-builds` if pnpm still lists ignored builds |
| Breaking changes in Prisma generator / config | Prisma 7 installed | Pin `prisma@^6`, `@prisma/client@^6`; no `prisma.config.ts` |
| `Do not know how to serialize a BigInt` | `BigInt` columns | All sizes are `Int` |
| `"false"` query/form value treated as `true` | implicit conversion | `enableImplicitConversion: false` + explicit `@Transform` |
| `passwordHash` in responses | `@Exclude` does not work on plain Prisma objects | Mappers + `SanitizeResponseInterceptor` |
| POST returns 201 where 200 expected | Nest default for POST | `@HttpCode` on every non-creating POST |
| `expiresIn` type error with `@nestjs/jwt` 11 | string TTLs | TTLs are numbers of seconds |
| Refresh fails with 401 when the access token expired | Guard rejects public routes with bad header | Public routes never fail in the guard |
| Unique constraint error when reordering | unique index on position | No unique on `position`; rewrite 0..n-1 |
| Tests hit 429 | Throttler active in tests | `skipIf` in test env; lockout is per-account and tested on purpose |
| Jest hangs after tests | Cron timers or open handles | `ScheduleModule` not imported in tests; `app.close()` in `afterAll` |
| Tests wipe the dev database | Wrong `DATABASE_URL` | `resetDb` refuses unless the URL contains `ritmo_test` |
| `ritmo_test` does not exist | Init script runs only on first volume creation | `docker compose down -v && docker compose up -d` |
| Port 5432 in use | Local Postgres | Docker maps to 5433 |
| Console buttons do nothing | CSP blocks inline JS | External `console.js`, `addEventListener` only |
| Safari loads nothing on localhost | CSP `upgrade-insecure-requests` | Directive disabled in `configureApp` |
| Swagger UI blank | CSP | No CSP on `/api/docs` |
| `dist/src/main.js` instead of `dist/main.js` | `prisma/` compiled by `nest build` | `tsconfig.build.json` excludes `prisma` |
| Multipart boolean or number fails validation | Multipart fields are strings | `@Transform` on those fields |
| Mail assertions flaky | Async listeners | `await emitAsync`; listeners catch their own errors |
| Upload left an orphan file after an error | Disk write before DB failure | Upload pattern deletes the file on error |
| Audio seeking broken | Missing `Accept-Ranges` / wrong `Content-Range` | Section 2.12 + B5 rules |
| Seek after a long pause fails in the browser | Stream token expired | 2-hour token; player re-requests the URL on error (frontend) |

## 7. Schedule and cut line

| Day | Steps | Target end state |
| --- | --- | --- |
| Day 1 | B0, B1, B2, B3, B4, B5 | Auth, uploads, releases, streaming done and tested |
| Day 2 | B6, B7, B8, B9, B10, B11, B12 | Everything else, console, seed, coverage |

If behind schedule, cut in this order (keep the endpoints' contracts; just skip the feature):
1. Bulk upload endpoint (single upload stays).
2. `GET /me/stats/top` and history genre filter.
3. Reports (keep user suspension).
4. PLAY_DROP alert.
5. Collaborators (owner-only playlists).

Never cut: auth with refresh, uploads with validation, search with pagination, release workflow, streaming, analytics summary and plays series, emails E1-E5, E2E coverage at least 70%.

## 8. Daily commands

```bash
# repo root
docker compose up -d
# backend/
pnpm install
pnpm db:migrate         # after schema changes
pnpm db:reset           # fresh dev DB + seed
pnpm start:dev          # http://localhost:3000 (console), /api/docs (Swagger)
pnpm test:e2e           # all E2E tests against ritmo_test
pnpm test:e2e test/auth # one file (pattern)
pnpm test:cov           # coverage report in coverage-e2e/
# Mailpit: http://localhost:8025
```
