import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import { EmailTokenType, Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { AuthEmailEvent, EVENTS } from '../common/events';
import { slugify } from '../common/utils/slugify';
import { uniqueSlug } from '../common/utils/unique-slug';
import { PrismaService } from '../prisma/prisma.service';
import { Me, toMe } from '../users/users.mapper';
import { hashPassword, newRawToken, sha256, verifyPassword } from './crypto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const LOCKOUT_WINDOW_MS = 15 * MINUTE; // failed attempts older than this start a new count
const LOCKOUT_DURATION_MS = 15 * MINUTE;
const MAX_FAILED_LOGINS = 5;
const VERIFY_EMAIL_TTL_MS = 24 * HOUR;
const RESET_PASSWORD_TTL_MS = 1 * HOUR;

/** Every place that returns a Me needs the artist profile and avatar. */
const ME_INCLUDE = { artist: true, avatar: true } as const;

/** Result of a login or refresh: the controller puts `refreshToken` into the cookie. */
export type Session = { accessToken: string; refreshToken: string; user: Me };

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly events: EventEmitter2,
  ) {}

  // ---------- register and email verification ----------

  async register(dto: RegisterDto): Promise<Me> {
    await this.assertNoConflicts(dto);
    const passwordHash = await hashPassword(dto.password);
    const rawToken = newRawToken();

    const user = await this.prisma.$transaction(async (tx) => {
      const artist = dto.artistName
        ? {
            create: {
              artistName: dto.artistName,
              slug: await this.uniqueArtistSlug(tx, dto.artistName),
            },
          }
        : undefined;
      const created = await tx.user.create({
        data: {
          email: dto.email,
          username: dto.username,
          displayName: dto.displayName,
          passwordHash,
          role: artist ? 'ARTIST' : 'LISTENER',
          artist,
        },
        include: ME_INCLUDE,
      });
      await this.createEmailToken(tx, created.id, 'VERIFY_EMAIL', rawToken);
      return created;
    });

    await this.emitAuthEmail(EVENTS.authVerifyEmail, user, rawToken);
    return toMe(user);
  }

  async verifyEmail(rawToken: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const token = await this.consumeEmailToken(tx, rawToken, 'VERIFY_EMAIL');
      await tx.user.update({
        where: { id: token.userId },
        data: { emailVerifiedAt: new Date() },
      });
    });
  }

  async resendVerification(userId: string): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    if (user.emailVerifiedAt)
      throw new ConflictException('Email already verified');

    const rawToken = newRawToken();
    await this.createEmailToken(this.prisma, user.id, 'VERIFY_EMAIL', rawToken);
    await this.emitAuthEmail(EVENTS.authVerifyEmail, user, rawToken);
  }

  // ---------- login, refresh, logout ----------

  async login(dto: LoginDto): Promise<Session> {
    const invalid = () =>
      new UnauthorizedException('Invalid email or password');
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user) throw invalid();

    const now = new Date();
    if (user.lockedUntil && user.lockedUntil > now) throw this.lockedError();

    if (!(await verifyPassword(user.passwordHash, dto.password))) {
      const recent =
        user.lastFailedLoginAt &&
        now.getTime() - user.lastFailedLoginAt.getTime() < LOCKOUT_WINDOW_MS;
      const count = recent ? user.failedLoginCount + 1 : 1;
      const locked = count >= MAX_FAILED_LOGINS;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: count,
          lastFailedLoginAt: now,
          lockedUntil: locked
            ? new Date(now.getTime() + LOCKOUT_DURATION_MS)
            : null,
        },
      });
      throw locked ? this.lockedError() : invalid();
    }

    if (user.suspendedAt) throw new ForbiddenException('Account suspended');

    const fresh = await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lastFailedLoginAt: null, lockedUntil: null },
      include: ME_INCLUDE,
    });
    const refreshToken = await this.createRefreshToken(
      this.prisma,
      user.id,
      randomUUID(),
    );
    return {
      accessToken: await this.signAccessToken(user.id),
      refreshToken,
      user: toMe(fresh),
    };
  }

  /**
   * Rotates a refresh token. Presenting a token that was already rotated means it was
   * probably stolen, so the whole token family is revoked.
   */
  async refresh(rawToken: string | undefined): Promise<Session> {
    if (!rawToken) throw new UnauthorizedException('Missing refresh token');

    // The transaction returns an outcome instead of throwing, so the family revocation
    // is committed and not rolled back by the error.
    const outcome = await this.prisma.$transaction(async (tx) => {
      const current = await tx.refreshToken.findUnique({
        where: { tokenHash: sha256(rawToken) },
      });
      if (!current) return { error: 'Invalid refresh token' } as const;

      const now = new Date();
      if (current.revokedAt) {
        await tx.refreshToken.updateMany({
          where: { familyId: current.familyId, revokedAt: null },
          data: { revokedAt: now },
        });
        return { error: 'Refresh token reuse detected' } as const;
      }
      if (current.expiresAt <= now)
        return { error: 'Refresh token expired' } as const;

      const user = await tx.user.findUnique({
        where: { id: current.userId },
        include: ME_INCLUDE,
      });
      if (!user || user.suspendedAt)
        return { error: 'Invalid refresh token' } as const;

      // Conditional revoke: if a parallel request rotated this token first, treat it as reuse.
      const { count } = await tx.refreshToken.updateMany({
        where: { id: current.id, revokedAt: null },
        data: { revokedAt: now },
      });
      if (count === 0)
        return { error: 'Refresh token reuse detected' } as const;

      const nextRaw = newRawToken();
      const next = await tx.refreshToken.create({
        data: this.refreshTokenData(user.id, current.familyId, nextRaw),
      });
      await tx.refreshToken.update({
        where: { id: current.id },
        data: { replacedById: next.id },
      });
      return { user, refreshToken: nextRaw } as const;
    });

    if ('error' in outcome) throw new UnauthorizedException(outcome.error);
    return {
      accessToken: await this.signAccessToken(outcome.user.id),
      refreshToken: outcome.refreshToken,
      user: toMe(outcome.user),
    };
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(rawToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async me(userId: string): Promise<Me> {
    return toMe(
      await this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        include: ME_INCLUDE,
      }),
    );
  }

  // ---------- password reset ----------

  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return; // same 202 answer either way, so emails cannot be probed

    const rawToken = newRawToken();
    await this.createEmailToken(
      this.prisma,
      user.id,
      'RESET_PASSWORD',
      rawToken,
    );
    await this.emitAuthEmail(EVENTS.authPasswordReset, user, rawToken);
  }

  async resetPassword(rawToken: string, password: string): Promise<void> {
    const passwordHash = await hashPassword(password);
    await this.prisma.$transaction(async (tx) => {
      const token = await this.consumeEmailToken(
        tx,
        rawToken,
        'RESET_PASSWORD',
      );
      await tx.user.update({
        where: { id: token.userId },
        data: {
          passwordHash,
          failedLoginCount: 0,
          lastFailedLoginAt: null,
          lockedUntil: null,
        },
      });
      // Log out every device: existing refresh tokens stop working.
      await tx.refreshToken.updateMany({
        where: { userId: token.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  }

  // ---------- helpers ----------

  private async assertNoConflicts(dto: RegisterDto): Promise<void> {
    if (await this.prisma.user.findUnique({ where: { email: dto.email } })) {
      throw new ConflictException('email is already registered');
    }
    if (
      await this.prisma.user.findUnique({ where: { username: dto.username } })
    ) {
      throw new ConflictException('username is already taken');
    }
    if (
      dto.artistName &&
      (await this.prisma.artistProfile.findFirst({
        where: { artistName: { equals: dto.artistName, mode: 'insensitive' } },
      }))
    ) {
      throw new ConflictException('artistName is already taken');
    }
  }

  private async uniqueArtistSlug(
    tx: Prisma.TransactionClient,
    artistName: string,
  ): Promise<string> {
    const base = slugify(artistName);
    const taken = await tx.artistProfile.findMany({
      where: { slug: { startsWith: base } },
      select: { slug: true },
    });
    return uniqueSlug(
      base,
      taken.map((a) => a.slug),
    );
  }

  private async createEmailToken(
    db: Prisma.TransactionClient,
    userId: string,
    type: EmailTokenType,
    rawToken: string,
  ): Promise<void> {
    const ttl =
      type === 'VERIFY_EMAIL' ? VERIFY_EMAIL_TTL_MS : RESET_PASSWORD_TTL_MS;
    await db.emailToken.create({
      data: {
        userId,
        type,
        tokenHash: sha256(rawToken),
        expiresAt: new Date(Date.now() + ttl),
      },
    });
  }

  /** Marks a valid email token as used and returns it; unknown, used or expired -> 400. */
  private async consumeEmailToken(
    tx: Prisma.TransactionClient,
    rawToken: string,
    type: EmailTokenType,
  ) {
    const now = new Date();
    const token = await tx.emailToken.findUnique({
      where: { tokenHash: sha256(rawToken) },
    });
    if (
      !token ||
      token.type !== type ||
      token.usedAt ||
      token.expiresAt <= now
    ) {
      throw new BadRequestException('Invalid or expired token');
    }
    // Conditional update so the same token cannot be used twice in parallel.
    const { count } = await tx.emailToken.updateMany({
      where: { id: token.id, usedAt: null },
      data: { usedAt: now },
    });
    if (count === 0) throw new BadRequestException('Invalid or expired token');
    return token;
  }

  private refreshTokenData(userId: string, familyId: string, rawToken: string) {
    const days = Number(this.config.getOrThrow<string>('REFRESH_TTL_DAYS'));
    return {
      userId,
      familyId,
      tokenHash: sha256(rawToken),
      expiresAt: new Date(Date.now() + days * 24 * HOUR),
    };
  }

  private async createRefreshToken(
    db: Prisma.TransactionClient,
    userId: string,
    familyId: string,
  ): Promise<string> {
    const rawToken = newRawToken();
    await db.refreshToken.create({
      data: this.refreshTokenData(userId, familyId, rawToken),
    });
    return rawToken;
  }

  private signAccessToken(userId: string): Promise<string> {
    return this.jwt.signAsync(
      { sub: userId },
      {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: Number(this.config.getOrThrow<string>('JWT_ACCESS_TTL_SEC')), // seconds, as a number
      },
    );
  }

  private lockedError(): HttpException {
    return new HttpException(
      'Too many failed attempts. Try again later.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  private async emitAuthEmail(
    event: string,
    user: { email: string; displayName: string },
    token: string,
  ): Promise<void> {
    const payload: AuthEmailEvent = {
      email: user.email,
      displayName: user.displayName,
      token,
    };
    await this.events.emitAsync(event, payload);
  }
}
