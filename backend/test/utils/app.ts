import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import { rm } from 'fs/promises';
import request from 'supertest';
import { hash } from '@node-rs/argon2';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/configure-app';
import { MailService } from '../../src/mail/mail.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { GENRES } from '../../src/common/constants/genres';

export type Ctx = {
  app: NestExpressApplication;
  prisma: PrismaService;
  mail: { send: jest.Mock };
};

export async function createTestApp(): Promise<Ctx> {
  const mail = { send: jest.fn().mockResolvedValue(undefined) };
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(MailService)
    .useValue(mail)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();
  return { app, prisma: app.get(PrismaService), mail };
}

export async function resetDb(prisma: PrismaService): Promise<void> {
  if (!process.env.DATABASE_URL?.includes('ritmo_test'))
    throw new Error('Refusing to reset a non-test database');
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (rows.length) {
    const list = rows.map((r) => `"public"."${r.tablename}"`).join(', ');
    await prisma.$executeRawUnsafe(
      `TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE;`,
    ); // table names come from the catalog, not user input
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
  opts: {
    role?: 'LISTENER' | 'ARTIST' | 'ADMIN';
    username?: string;
    verified?: boolean;
    artistName?: string;
  } = {},
) {
  const role = opts.role ?? 'LISTENER';
  const username = (
    opts.username ??
    `${role.toLowerCase()}_${Math.random().toString(36).slice(2, 8)}`
  ).toLowerCase();
  const user = await ctx.prisma.user.create({
    data: {
      email: `${username}@test.local`,
      username,
      displayName: username,
      role,
      passwordHash: await hash(PASSWORD),
      emailVerifiedAt: opts.verified === false ? null : new Date(),
      ...(role === 'ARTIST' && {
        artist: {
          create: {
            artistName: opts.artistName ?? `Artist ${username}`,
            slug: username.replace(/_/g, '-'),
          },
        },
      }),
    },
    include: { artist: true },
  });
  const res = await request(ctx.app.getHttpServer())
    .post('/api/auth/login')
    .send({ email: user.email, password: PASSWORD })
    .expect(200);
  const cookie = res.headers['set-cookie'] as unknown as string[];
  const { accessToken } = res.body as { accessToken: string };
  return {
    user,
    token: accessToken,
    cookie,
    auth: { Authorization: `Bearer ${accessToken}` },
  };
}
