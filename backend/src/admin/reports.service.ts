import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ReportTarget } from '@prisma/client';
import {
  isAlbumPublic,
  isPrivileged,
  isTrackPublic,
} from '../catalog/visibility';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { paginate, Paginated, skipTake } from '../common/pagination/pagination';
import { PlaylistsService } from '../playlists/playlists.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateReportDto,
  ReportQueryDto,
  ResolveReportDto,
} from './dto/admin.dto';
import { Report, reportInclude, toReport } from './admin.mapper';

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly playlists: PlaylistsService,
  ) {}

  async create(user: AuthUser, dto: CreateReportDto): Promise<Report> {
    await this.assertTargetVisible(user, dto.targetType, dto.targetId);
    const report = await this.prisma.report.create({
      data: {
        reporterId: user.id,
        targetType: dto.targetType,
        targetId: dto.targetId,
        reason: dto.reason,
        details: dto.details || null,
      },
      include: reportInclude,
    });
    return toReport(report);
  }

  /** Newest first; filter by status and reason. */
  async list(q: ReportQueryDto): Promise<Paginated<Report>> {
    const where = { status: q.status, reason: q.reason };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.report.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        include: reportInclude,
        ...skipTake(q),
      }),
      this.prisma.report.count({ where }),
    ]);
    return paginate(rows.map(toReport), total, q);
  }

  /** Only an OPEN report can be resolved; the conditional update makes a second resolve 409. */
  async resolve(
    admin: AuthUser,
    reportId: string,
    dto: ResolveReportDto,
  ): Promise<Report> {
    const { count } = await this.prisma.report.updateMany({
      where: { id: reportId, status: 'OPEN' },
      data: {
        status: dto.status,
        resolutionNote: dto.note ?? null,
        resolverId: admin.id,
        resolvedAt: new Date(),
      },
    });
    if (count === 0) {
      const exists = await this.prisma.report.count({
        where: { id: reportId },
      });
      if (!exists) throw new NotFoundException('Report not found');
      throw new ConflictException('Report is already resolved');
    }
    return toReport(
      await this.prisma.report.findUniqueOrThrow({
        where: { id: reportId },
        include: reportInclude,
      }),
    );
  }

  /** A target the reporter cannot see answers 404, like everywhere else (ADR-043). */
  private async assertTargetVisible(
    user: AuthUser,
    type: ReportTarget,
    id: string,
  ): Promise<void> {
    if (type === 'PLAYLIST') {
      await this.playlists.getAccess(id, user); // 404 for private playlists without a role
      return;
    }
    if (type === 'ALBUM') {
      const album = await this.prisma.album.findUnique({ where: { id } });
      if (
        !album ||
        album.deletedAt ||
        !(isAlbumPublic(album) || isPrivileged(user, album.artistId))
      ) {
        throw new NotFoundException('Album not found');
      }
      return;
    }
    const track = await this.prisma.track.findUnique({
      where: { id },
      include: { album: true },
    });
    if (
      !track ||
      track.album.deletedAt ||
      !(
        isTrackPublic(track, track.album) ||
        isPrivileged(user, track.album.artistId)
      )
    ) {
      throw new NotFoundException('Track not found');
    }
  }
}
