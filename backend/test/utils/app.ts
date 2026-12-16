import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import { rm } from 'fs/promises';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/configure-app';
import { PrismaService } from '../../src/prisma/prisma.service';
import { GENRES } from '../../src/common/constants/genres';

export type Ctx = {
  app: NestExpressApplication;
  prisma: PrismaService;
  mail: { send: jest.Mock };
};

export async function createTestApp(): Promise<Ctx> {
  const mail = { send: jest.fn().mockResolvedValue(undefined) };
  // MailService does not exist yet; B10 adds `.overrideProvider(MailService).useValue(mail)` here.
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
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

// createUser() is added in B2, once /api/auth/login exists.
