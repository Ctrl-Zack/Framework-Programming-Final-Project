import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ReleaseStatus, Role } from '@prisma/client';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { paginate, Paginated, skipTake } from '../common/pagination/pagination';
import { jakartaDateKey, jakartaDayStartUtc } from '../common/utils/dates';
import { PrismaService } from '../prisma/prisma.service';
import {
  AdminUser,
  adminUserInclude,
  PlatformStats,
  toAdminUser,
} from './admin.mapper';
import { AdminUsersQueryDto } from './dto/admin.dto';

@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Newest accounts first; `q` matches username or email, case-insensitive. */
  async list(q: AdminUsersQueryDto): Promise<Paginated<AdminUser>> {
    const text = q.q?.trim();
    const where: Prisma.UserWhereInput = {
      role: q.role,
      suspendedAt:
        q.suspended === undefined
          ? undefined
          : q.suspended
            ? { not: null }
            : null,
      OR: text
        ? [
            { username: { contains: text, mode: 'insensitive' } },
            { email: { contains: text, mode: 'insensitive' } },
          ]
        : undefined,
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        include: adminUserInclude,
        ...skipTake(q),
      }),
      this.prisma.user.count({ where }),
    ]);
    return paginate(rows.map(toAdminUser), total, q);
  }

  /**
   * Suspending revokes every refresh token; the access guard re-reads `suspendedAt` on each
   * request, so the user is blocked (403) immediately. Admins cannot suspend themselves.
   */
  async setSuspended(
    admin: AuthUser,
    userId: string,
    suspended: boolean,
  ): Promise<AdminUser> {
    if (userId === admin.id)
      throw new ConflictException('You cannot suspend yourself');
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const updated = await this.prisma.$transaction(async (tx) => {
      if (suspended) {
        await tx.refreshToken.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return tx.user.update({
        where: { id: userId },
        // Keep the original time when suspending an already suspended user.
        data: {
          suspendedAt: suspended ? (user.suspendedAt ?? new Date()) : null,
        },
        include: adminUserInclude,
      });
    });
    return toAdminUser(updated);
  }

  /** Every enum value appears, with 0 when there are none. Soft-deleted albums are not counted. */
  async stats(): Promise<PlatformStats> {
    const [roles, statuses, openReports, playsToday] = await Promise.all([
      this.prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
      this.prisma.album.groupBy({
        by: ['status'],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.report.count({ where: { status: 'OPEN' } }),
      this.prisma.play.count({
        where: { playedAt: { gte: jakartaDayStartUtc(jakartaDateKey()) } },
      }),
    ]);
    const usersByRole = Object.fromEntries(
      Object.values(Role).map((r) => [r, 0]),
    ) as Record<Role, number>;
    for (const g of roles) usersByRole[g.role] = g._count._all;
    const albumsByStatus = Object.fromEntries(
      Object.values(ReleaseStatus).map((s) => [s, 0]),
    ) as Record<ReleaseStatus, number>;
    for (const g of statuses) albumsByStatus[g.status] = g._count._all;
    return { usersByRole, albumsByStatus, openReports, playsToday };
  }
}
