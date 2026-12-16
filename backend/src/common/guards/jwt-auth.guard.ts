import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

export type AuthUser = {
  id: string;
  role: Role;
  username: string;
  emailVerified: boolean;
  artistId: string | null;
};

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic =
      this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
        ctx.getHandler(),
        ctx.getClass(),
      ]) ?? false;
    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;

    if (!token) {
      if (isPublic) return true;
      throw new UnauthorizedException('Missing access token');
    }

    let sub: string;
    try {
      ({ sub } = await this.jwt.verifyAsync<{ sub: string }>(token, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      }));
    } catch {
      if (isPublic) return true;
      throw new UnauthorizedException('Invalid or expired access token');
    }

    // Loaded on every request so suspensions and role changes apply immediately.
    const user = await this.prisma.user.findUnique({
      where: { id: sub },
      select: {
        id: true,
        role: true,
        username: true,
        emailVerifiedAt: true,
        suspendedAt: true,
        artist: { select: { id: true } },
      },
    });
    if (!user || user.suspendedAt) {
      if (isPublic) return true;
      if (!user) throw new UnauthorizedException('User no longer exists');
      throw new ForbiddenException('Account suspended');
    }
    req.user = {
      id: user.id,
      role: user.role,
      username: user.username,
      emailVerified: !!user.emailVerifiedAt,
      artistId: user.artist?.id ?? null,
    };
    return true;
  }
}
