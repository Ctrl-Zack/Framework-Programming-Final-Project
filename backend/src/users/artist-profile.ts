import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { slugify } from '../common/utils/slugify';
import { uniqueSlug } from '../common/utils/unique-slug';

/** Artist names are unique regardless of case ("Kaset Biru" = "KASET BIRU"). */
export async function assertArtistNameFree(
  db: Prisma.TransactionClient,
  artistName: string,
): Promise<void> {
  const taken = await db.artistProfile.findFirst({
    where: { artistName: { equals: artistName, mode: 'insensitive' } },
  });
  if (taken) throw new ConflictException('artistName is already taken');
}

/** Global artist slug from the name; `-2`, `-3`, ... when taken. */
export async function uniqueArtistSlug(
  db: Prisma.TransactionClient,
  artistName: string,
): Promise<string> {
  const base = slugify(artistName);
  const taken = await db.artistProfile.findMany({
    where: { slug: { startsWith: base } },
    select: { slug: true },
  });
  return uniqueSlug(
    base,
    taken.map((a) => a.slug),
  );
}
