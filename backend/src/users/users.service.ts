import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { MediaService } from '../files/media.service';
import { StorageService } from '../files/storage.service';
import { PrismaService } from '../prisma/prisma.service';
import { safeOriginalName, UploadedFileLike } from '../catalog/upload-utils';
import { assertArtistNameFree, uniqueArtistSlug } from './artist-profile';
import { CreateArtistProfileDto, UpdateMeDto } from './dto/me.dto';
import { Me, toMe } from './users.mapper';

const ME_INCLUDE = { artist: true, avatar: true } as const;
const AVATAR_SIZE = 256;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly media: MediaService,
  ) {}

  async getMe(userId: string): Promise<Me> {
    return toMe(
      await this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        include: ME_INCLUDE,
      }),
    );
  }

  async update(userId: string, dto: UpdateMeDto): Promise<Me> {
    const current = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    // Merge so that sending one preference keeps the other one. DTO fields that were not
    // sent exist as `undefined` (ES2022 class fields), so they are filtered out first.
    const sentPrefs = Object.fromEntries(
      Object.entries(dto.emailPrefs ?? {}).filter(([, v]) => v !== undefined),
    );
    const emailPrefs = dto.emailPrefs
      ? {
          ...(current.emailPrefs as Prisma.JsonObject),
          ...sentPrefs,
        }
      : undefined;

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        displayName: dto.displayName,
        bio: dto.bio === undefined ? undefined : dto.bio || null,
        emailPrefs,
      },
      include: ME_INCLUDE,
    });
    return toMe(user);
  }

  /** Avatars do not count toward the artist storage quota. */
  async uploadAvatar(userId: string, file: UploadedFileLike): Promise<Me> {
    const webp = await this.media.processImage(file.buffer, {
      size: AVATAR_SIZE,
    });
    const current = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { avatar: true },
    });

    await this.storage.writeThen('images', 'webp', webp, (storedPath) =>
      this.prisma.$transaction(async (tx) => {
        const asset = await tx.fileAsset.create({
          data: {
            ownerId: userId,
            kind: 'AVATAR',
            originalName: safeOriginalName(file.originalname),
            storedPath,
            mimeType: 'image/webp',
            sizeBytes: webp.length,
          },
        });
        await tx.user.update({
          where: { id: userId },
          data: { avatarId: asset.id },
        });
        if (current.avatar)
          await tx.fileAsset.delete({ where: { id: current.avatar.id } });
      }),
    );

    if (current.avatar) await this.storage.remove(current.avatar.storedPath);
    return this.getMe(userId);
  }

  /** Turns a listener into an artist. The guard reads the role from the database, so the current token keeps working. */
  async becomeArtist(user: AuthUser, dto: CreateArtistProfileDto): Promise<Me> {
    if (user.role === 'ARTIST')
      throw new ConflictException('Already an artist');
    await assertArtistNameFree(this.prisma, dto.artistName);

    await this.prisma.$transaction(async (tx) => {
      await tx.artistProfile.create({
        data: {
          userId: user.id,
          artistName: dto.artistName,
          slug: await uniqueArtistSlug(tx, dto.artistName),
        },
      });
      await tx.user.update({
        where: { id: user.id },
        data: { role: 'ARTIST' },
      });
    });
    return this.getMe(user.id);
  }
}
