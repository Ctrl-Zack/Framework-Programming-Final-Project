// Development seed (B12): `pnpm db:seed`, or automatically after `pnpm db:reset`.
// Everything is synthetic: made-up names, generated covers and sine-tone audio (SECURITY_COMPLIANCE.md 4-5).
// It skips everything when the admin already exists, so running it twice is safe.
import {
  AlbumType,
  CassetteStyle,
  PrismaClient,
  ReleaseStatus,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import { mkdir, readdir, rm, writeFile } from 'fs/promises';
import { join } from 'path';
import sharp from 'sharp';
import { hashPassword } from '../src/auth/crypto';
import { BlendEngineService } from '../src/blends/blend-engine.service';
import { GENRES } from '../src/common/constants/genres';
import {
  addDays,
  dateKeyToDate,
  jakartaDateKey,
  jakartaDayStartUtc,
} from '../src/common/utils/dates';
import { slugify } from '../src/common/utils/slugify';
import { makeWav } from '../test/fixtures/make-fixtures';

const PEAK_COUNT = 100;

/**
 * Generates a WAV with a smooth verse/chorus amplitude envelope and returns its exact
 * 100 normalized peaks (0..100) so the waveform scrubber looks musical instead of flat.
 */
function makeEnvelopedWav(
  seconds: number,
  freq: number,
  phaseSeed: number,
): { buffer: Buffer; peaks: number[] } {
  const sampleRate = 8000;
  const totalSamples = Math.floor(seconds * sampleRate);
  const dataSize = totalSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  const bucketSize = totalSamples / PEAK_COUNT;
  const rawPeaks = new Array<number>(PEAK_COUNT).fill(0);
  let maxPeak = 0;

  for (let i = 0; i < totalSamples; i++) {
    const pos = i / totalSamples;
    const fadeIn = Math.min(1, pos / 0.08);
    const fadeOut = Math.min(1, (1 - pos) / 0.1);
    const swell =
      0.5 +
      0.32 * Math.sin(pos * Math.PI * 4 + phaseSeed) +
      0.18 * Math.abs(Math.sin(pos * Math.PI * 19 + phaseSeed * 1.7));
    const amp = fadeIn * fadeOut * Math.min(1, Math.max(0.12, swell));
    const sample = Math.round(
      Math.sin((2 * Math.PI * freq * i) / sampleRate) * 9000 * amp,
    );
    buffer.writeInt16LE(sample, 44 + i * 2);

    const bucket = Math.min(PEAK_COUNT - 1, Math.floor(i / bucketSize));
    const abs = Math.abs(sample);
    if (abs > rawPeaks[bucket]) rawPeaks[bucket] = abs;
    if (abs > maxPeak) maxPeak = abs;
  }

  const peaks = rawPeaks.map((v) =>
    maxPeak > 0 ? Math.round((v / maxPeak) * 100) : 0,
  );
  return { buffer, peaks };
}

const prisma = new PrismaClient();
const UPLOAD_ROOT = join(process.cwd(), process.env.UPLOAD_DIR ?? './uploads');
const TODAY = jakartaDateKey();
const YEAR = Number(TODAY.slice(0, 4));
const PLAY_COUNT = 600;
const PLAY_DAYS = 30;

/** Small seeded random generator, so every seed run produces the same data. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(42);
const pick = <T>(items: T[]): T => items[Math.floor(rand() * items.length)];
const between = (min: number, max: number) =>
  min + Math.floor(rand() * (max - min + 1));

// ---------- files ----------

const escXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** 640x640 solid colour with the title drawn on it, as WebP (like MediaService output). */
async function makeCover(title: string, color: string): Promise<Buffer> {
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640">
      <rect x="40" y="250" width="560" height="140" fill="#ffffff" opacity="0.85"/>
      <text x="320" y="335" font-family="Arial, sans-serif" font-size="44" text-anchor="middle" fill="#222">${escXml(title)}</text>
    </svg>`,
  );
  return sharp({
    create: { width: 640, height: 640, channels: 3, background: color },
  })
    .composite([{ input: svg }])
    .webp({ quality: 80 })
    .toBuffer();
}

/** Writes a file under a random UUID name and creates its FileAsset row (same layout as StorageService). */
async function storeFile(
  ownerId: string,
  kind: 'AUDIO' | 'COVER' | 'PLAYLIST_COVER',
  buffer: Buffer,
  originalName: string,
) {
  const folder = kind === 'AUDIO' ? 'audio' : 'images';
  const storedPath = `${folder}/${randomUUID()}.${kind === 'AUDIO' ? 'wav' : 'webp'}`;
  await writeFile(join(UPLOAD_ROOT, storedPath), buffer);
  return prisma.fileAsset.create({
    data: {
      ownerId,
      kind,
      originalName,
      storedPath,
      mimeType: kind === 'AUDIO' ? 'audio/wav' : 'image/webp',
      sizeBytes: buffer.length,
    },
  });
}

/** Only on a fresh database: remove files left over from before the reset (ADR-046). */
async function clearUploads(): Promise<void> {
  for (const folder of ['audio', 'images']) {
    const dir = join(UPLOAD_ROOT, folder);
    await mkdir(dir, { recursive: true });
    for (const name of await readdir(dir))
      await rm(join(dir, name), { force: true });
  }
}

// ---------- catalogue ----------

let codeCounter = 0;
const nextCode = () => `RTM-${YEAR}-${String(++codeCounter).padStart(6, '0')}`;

type AlbumSpec = {
  title: string;
  type: AlbumType;
  genre: string; // genre slug
  releaseDate: string;
  color: string;
  style: CassetteStyle;
  status: ReleaseStatus;
  tracks: string[];
  reason?: string; // for REJECTED
};

const SEED_LYRICS: Record<
  string,
  { lyrics?: string; syncedLyrics?: { timeMs: number; text: string }[] }
> = {
  // Side A Stories (Pita Kaset)
  'Rewind Morning': {
    lyrics:
      'Press rewind before the kettle sings\nSunlight stripes across the wooden floor\nTape reels hum a quiet morning tune\nHold the note until the day begins\nTurn to Side B when the coffee cools\nKeep the window open to the breeze',
    syncedLyrics: [
      { timeMs: 2000, text: 'Press rewind before the kettle sings' },
      { timeMs: 7500, text: 'Sunlight stripes across the wooden floor' },
      { timeMs: 13500, text: 'Tape reels hum a quiet morning tune' },
      { timeMs: 19500, text: '' },
      { timeMs: 24500, text: 'Hold the note until the day begins' },
      { timeMs: 31500, text: 'Turn to Side B when the coffee cools' },
      { timeMs: 38000, text: 'Keep the window open to the breeze' },
    ],
  },
  'Paper Sleeve': {
    lyrics:
      'Faded ink along the cardboard spine\nThree songs written for the bus ride home\nKeep the plastic tab unbroken still\nDusty corners on a rented shelf\nHand-drawn letters tell you where to start',
  },
  'Pencil Fix': {
    syncedLyrics: [
      { timeMs: 2500, text: 'Slack brown ribbon tangled in the door' },
      { timeMs: 8500, text: 'Grab a yellow pencil from the drawer' },
      { timeMs: 15000, text: 'Spin it gently till the slack is gone' },
      { timeMs: 22000, text: '' },
      { timeMs: 27000, text: 'Click the lid and wait to hear the drum' },
      { timeMs: 34500, text: 'Nothing broken that we cannot wind' },
    ],
  },
  // Chrome Weather (Pita Kaset)
  'Static Rain': {
    syncedLyrics: [
      { timeMs: 2000, text: 'Drops keep tapping on the studio glass' },
      { timeMs: 8500, text: 'Chrome tape glowing in the dashboard light' },
      { timeMs: 15500, text: 'Every hiss becomes a steady beat' },
      { timeMs: 22500, text: '' },
      { timeMs: 27500, text: 'Fade out slowly as the signal clears' },
      { timeMs: 35000, text: 'Midnight wipers keeping time with us' },
    ],
  },
  'Low Battery': {
    lyrics:
      'Orange lamp is blinking by the dial\nTempo drags a little on the hook\nFind two spares inside the jacket pocket\nHold the pitch until the chorus lands',
  },
  // Porch Recordings (Reel Neighbours)
  'Screen Door Swing': {
    lyrics:
      'Wooden latch clicks softly down the hall\nEvening crickets tune their steady fifths\nPass the teacup underneath the porch\nTwo old guitars trade a crooked line\nLast tram whistles past the corner store\nLeave the porch light burning through the song',
    syncedLyrics: [
      { timeMs: 2000, text: 'Wooden latch clicks softly down the hall' },
      { timeMs: 8000, text: 'Evening crickets tune their steady fifths' },
      { timeMs: 14500, text: 'Pass the teacup underneath the porch' },
      { timeMs: 21000, text: '' },
      { timeMs: 26500, text: 'Two old guitars trade a crooked line' },
      { timeMs: 33000, text: 'Last tram whistles past the corner store' },
      { timeMs: 40000, text: 'Leave the porch light burning through the song' },
    ],
  },
  'Lemon Tea Waltz': {
    lyrics:
      'Steam curls upward from a chipped blue mug\nThree-four swaying on the creaking steps\nCloud shadows drift across the garden wall\nHumming softly till the kettle cools',
  },
  // Clear Shell Sessions (Reel Neighbours)
  'Loud Window': {
    syncedLyrics: [
      { timeMs: 2000, text: 'Amplifier buzzing through the blinds' },
      { timeMs: 8500, text: 'Count it off and rattle every frame' },
      { timeMs: 15000, text: 'Neighbours wave instead of shutting doors' },
      { timeMs: 21500, text: '' },
      { timeMs: 27000, text: 'Turn the level right before the red' },
      { timeMs: 34000, text: 'One more chorus down the quiet street' },
    ],
  },
  'Fuzz Mailbox': {
    lyrics:
      'Blue bike leaning on the painted gate\nPostcards stacked beside the pedal board\nWarm distortion echoing the lane\nTape stops cleanly on the final chord',
  },
};

async function createAlbum(
  artist: { id: string; userId: string },
  adminId: string,
  spec: AlbumSpec,
) {
  const genre = await prisma.genre.findUniqueOrThrow({
    where: { slug: spec.genre },
  });
  const cover = await storeFile(
    artist.userId,
    'COVER',
    await makeCover(spec.title, spec.color),
    `${slugify(spec.title)}.png`,
  );
  const submitted = spec.status !== 'DRAFT';
  const createdAt = jakartaDayStartUtc(addDays(TODAY, -40));
  const album = await prisma.album.create({
    data: {
      artistId: artist.id,
      genreId: genre.id,
      title: spec.title,
      slug: slugify(spec.title),
      type: spec.type,
      description: `A synthetic ${spec.type.toLowerCase()} of generated sine tones for the Ritmo demo.`,
      releaseDate: dateKeyToDate(spec.releaseDate),
      status: spec.status,
      cassetteColor: spec.color,
      cassetteStyle: spec.style,
      coverId: cover.id,
      rightsConfirmedAt: submitted ? createdAt : null,
      submittedAt: submitted ? createdAt : null,
      publishedAt:
        spec.status === 'PUBLISHED'
          ? jakartaDayStartUtc(spec.releaseDate)
          : null,
      createdAt,
    },
  });

  const tracks = [];
  for (const [i, title] of spec.tracks.entries()) {
    const seconds = between(45, 90);
    const freq = between(220, 880);
    const skipPeaks = title === 'Last Loop';
    const wav = skipPeaks
      ? { buffer: makeWav(seconds, freq), peaks: [] }
      : makeEnvelopedWav(seconds, freq, rand() * Math.PI * 2);
    const audio = await storeFile(
      artist.userId,
      'AUDIO',
      wav.buffer,
      `${slugify(title)}.wav`,
    );
    tracks.push(
      await prisma.track.create({
        data: {
          albumId: album.id,
          code: nextCode(),
          title,
          trackNumber: i + 1,
          durationSec: seconds,
          explicit: rand() < 0.15,
          lyrics: SEED_LYRICS[title]?.lyrics ?? null,
          syncedLyrics: SEED_LYRICS[title]?.syncedLyrics ?? undefined,
          peaks: wav.peaks,
          audioId: audio.id,
        },
      }),
    );
  }

  // Status log, as the release workflow would have written it.
  const log: {
    from: ReleaseStatus | null;
    to: ReleaseStatus;
    actorId: string;
    reason?: string;
  }[] = [{ from: null, to: 'DRAFT', actorId: artist.userId }];
  if (submitted)
    log.push({ from: 'DRAFT', to: 'PENDING_REVIEW', actorId: artist.userId });
  if (spec.status === 'PUBLISHED')
    log.push({ from: 'PENDING_REVIEW', to: 'PUBLISHED', actorId: adminId });
  if (spec.status === 'REJECTED')
    log.push({
      from: 'PENDING_REVIEW',
      to: 'REJECTED',
      actorId: adminId,
      reason: spec.reason,
    });
  for (const [i, entry] of log.entries()) {
    await prisma.releaseStatusLog.create({
      data: {
        albumId: album.id,
        actorId: entry.actorId,
        fromStatus: entry.from,
        toStatus: entry.to,
        reason: entry.reason ?? null,
        createdAt: new Date(createdAt.getTime() + i * 3600_000),
      },
    });
  }
  return { album, tracks };
}

// ---------- main ----------

async function main(): Promise<void> {
  if (await prisma.user.findUnique({ where: { email: 'admin@ritmo.local' } })) {
    console.log('Seed skipped: admin@ritmo.local already exists.');
    return;
  }
  if ((await prisma.user.count()) === 0) await clearUploads();
  await mkdir(join(UPLOAD_ROOT, 'audio'), { recursive: true });
  await mkdir(join(UPLOAD_ROOT, 'images'), { recursive: true });

  await prisma.genre.createMany({ data: GENRES, skipDuplicates: true });

  // The admin password must pass the same rule as registration (8-64 characters, upper, lower, digit, symbol).
  // This also catches an unquoted `#` in .env, which cuts the value short (ADR-047).
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? '';
  const strong =
    /[a-z]/.test(adminPassword) &&
    /[A-Z]/.test(adminPassword) &&
    /\d/.test(adminPassword) &&
    /[^A-Za-z0-9]/.test(adminPassword);
  if (adminPassword.length < 8 || adminPassword.length > 64 || !strong) {
    throw new Error(
      'SEED_ADMIN_PASSWORD is missing or weak; set a strong value in .env (quote it if it contains #).',
    );
  }

  // Users (all verified).
  const verified = new Date();
  const user = async (
    email: string,
    username: string,
    displayName: string,
    password: string,
    role: 'ADMIN' | 'ARTIST' | 'LISTENER',
  ) =>
    prisma.user.create({
      data: {
        email,
        username,
        displayName,
        role,
        passwordHash: await hashPassword(password),
        emailVerifiedAt: verified,
      },
    });
  const admin = await user(
    'admin@ritmo.local',
    'admin',
    'Ritmo Admin',
    adminPassword,
    'ADMIN',
  );
  const artistUser = await user(
    'artist@ritmo.local',
    'pitakaset',
    'Pita Kaset',
    'Artist#12345',
    'ARTIST',
  );
  const artist2User = await user(
    'artist2@ritmo.local',
    'reelneighbours',
    'Reel Neighbours',
    'Artist#12345',
    'ARTIST',
  );
  const listener = await user(
    'listener@ritmo.local',
    'listener',
    'Demo Listener',
    'Listener#12345',
    'LISTENER',
  );
  const pita = await prisma.artistProfile.create({
    data: {
      userId: artistUser.id,
      artistName: 'Pita Kaset',
      slug: 'pita-kaset',
    },
  });
  const reel = await prisma.artistProfile.create({
    data: {
      userId: artist2User.id,
      artistName: 'Reel Neighbours',
      slug: 'reel-neighbours',
    },
  });
  const asArtist = (p: { id: string; userId: string }) => ({
    id: p.id,
    userId: p.userId,
  });

  // Albums: two published per artist, plus a draft, a pending and a rejected one for Pita Kaset.
  const published = [
    await createAlbum(asArtist(pita), admin.id, {
      title: 'Side A Stories',
      type: 'ALBUM',
      genre: 'pop',
      releaseDate: '2024-03-15',
      color: '#E4572E',
      style: 'CLASSIC',
      status: 'PUBLISHED',
      tracks: [
        'Rewind Morning',
        'Paper Sleeve',
        'Pencil Fix',
        'Hiss and Hum',
        'Last Loop',
      ],
    }),
    await createAlbum(asArtist(pita), admin.id, {
      title: 'Chrome Weather',
      type: 'EP',
      genre: 'electronic',
      releaseDate: addDays(TODAY, -20),
      color: '#2E86AB',
      style: 'CHROME',
      status: 'PUBLISHED',
      tracks: [
        'Static Rain',
        'Low Battery',
        'Night Bus Signal',
        'Auto Reverse',
        'Metal Bias',
      ],
    }),
    await createAlbum(asArtist(reel), admin.id, {
      title: 'Porch Recordings',
      type: 'ALBUM',
      genre: 'jazz',
      releaseDate: '2023-09-01',
      color: '#3A7D44',
      style: 'METAL',
      status: 'PUBLISHED',
      tracks: [
        'Screen Door Swing',
        'Lemon Tea Waltz',
        'Neighbour Blues',
        'Garden Hose Solo',
        'Streetlight Coda',
      ],
    }),
    await createAlbum(asArtist(reel), admin.id, {
      title: 'Clear Shell Sessions',
      type: 'EP',
      genre: 'rock',
      releaseDate: '2025-06-20',
      color: '#F6AE2D',
      style: 'CLEAR',
      status: 'PUBLISHED',
      tracks: [
        'Loud Window',
        'Fuzz Mailbox',
        'Garage Door',
        'Spare Key',
        'Cul-de-sac',
      ],
    }),
  ];
  await createAlbum(asArtist(pita), admin.id, {
    title: 'Unfinished Demos',
    type: 'SINGLE',
    genre: 'pop',
    releaseDate: addDays(TODAY, 30),
    color: '#8E6C8A',
    style: 'CLASSIC',
    status: 'DRAFT',
    tracks: ['Rough Idea'],
  });
  await createAlbum(asArtist(pita), admin.id, {
    title: 'Waiting Room',
    type: 'EP',
    genre: 'lo-fi',
    releaseDate: addDays(TODAY, 7),
    color: '#5C6B73',
    style: 'CHROME',
    status: 'PENDING_REVIEW',
    tracks: ['Queue Number', 'Soft Chime', 'Window Seat'],
  });
  await createAlbum(asArtist(pita), admin.id, {
    title: 'Noisy Copy',
    type: 'SINGLE',
    genre: 'rock',
    releaseDate: addDays(TODAY, 3),
    color: '#B23A48',
    style: 'METAL',
    status: 'REJECTED',
    tracks: ['Borrowed Riff'],
    reason: 'The cover text is unreadable; please upload a clearer image.',
  });
  await prisma.codeCounter.upsert({
    where: { year: YEAR },
    create: { year: YEAR, value: codeCounter },
    update: { value: codeCounter },
  });

  // Storage used = every file the artist owns (covers and audio), like the quota service counts it.
  for (const profile of [pita, reel]) {
    const { _sum } = await prisma.fileAsset.aggregate({
      where: { ownerId: profile.userId },
      _sum: { sizeBytes: true },
    });
    await prisma.artistProfile.update({
      where: { id: profile.id },
      data: { storageUsedBytes: _sum.sizeBytes ?? 0 },
    });
  }

  const publicTracks = published.flatMap((p) => p.tracks);
  const daysAgo = (d: number) =>
    new Date(
      jakartaDayStartUtc(addDays(TODAY, -d)).getTime() +
        between(8, 22) * 3600_000,
    );

  // Mixtape: public, 6 tracks, Reel Neighbours' account as an accepted editor.
  const mixtapeCover = await storeFile(
    listener.id,
    'PLAYLIST_COVER',
    await makeCover('Late Night Mixtape', '#1F2041'),
    'mixtape.png',
  );
  const mixtape = await prisma.playlist.create({
    data: {
      ownerId: listener.id,
      title: 'Late Night Mixtape',
      description: 'Six tapes for the bus home.',
      visibility: 'PUBLIC',
      cassetteColor: '#1F2041',
      coverId: mixtapeCover.id,
    },
  });
  for (const [position, track] of [0, 6, 10, 15, 3, 18]
    .map((i) => publicTracks[i])
    .entries()) {
    await prisma.playlistTrack.create({
      data: {
        playlistId: mixtape.id,
        trackId: track.id,
        position,
        addedById: position < 4 ? listener.id : artist2User.id,
      },
    });
  }
  await prisma.playlistCollaborator.create({
    data: {
      playlistId: mixtape.id,
      userId: artist2User.id,
      role: 'EDITOR',
      status: 'ACCEPTED',
      invitedAt: daysAgo(10),
    },
  });

  // Follows, likes and saves with spread-out dates.
  await prisma.follow.createMany({
    data: [
      { userId: listener.id, artistId: pita.id, createdAt: daysAgo(25) },
      { userId: listener.id, artistId: reel.id, createdAt: daysAgo(12) },
      { userId: artist2User.id, artistId: pita.id, createdAt: daysAgo(3) },
    ],
  });
  await prisma.trackLike.createMany({
    data: [0, 2, 5, 11, 16].map((i, n) => ({
      userId: listener.id,
      trackId: publicTracks[i].id,
      createdAt: daysAgo(2 + n * 5),
    })),
  });
  await prisma.albumSave.createMany({
    data: [
      {
        userId: listener.id,
        albumId: published[1].album.id,
        createdAt: daysAgo(15),
      },
      {
        userId: listener.id,
        albumId: published[2].album.id,
        createdAt: daysAgo(4),
      },
    ],
  });

  // Plays: about 600 over the last 30 days. Earlier tracks of each album are played more (weights),
  // a third come from the listener and the rest from 40 generated guest keys.
  const guests = Array.from(
    { length: 40 },
    () =>
      `g:${Math.floor(rand() * 2 ** 52)
        .toString(16)
        .padStart(32, '0')
        .slice(0, 32)}`,
  );
  const weighted = publicTracks.flatMap((t, i) =>
    Array.from({ length: 6 - (i % 5) }, () => t),
  );
  const plays = Array.from({ length: PLAY_COUNT }, () => {
    const track = pick(weighted);
    const fromListener = rand() < 0.33;
    return {
      trackId: track.id,
      userId: fromListener ? listener.id : null,
      listenerKey: fromListener ? `u:${listener.id}` : pick(guests),
      listenedSec: between(Math.min(30, track.durationSec), track.durationSec),
      playedAt: new Date(
        daysAgo(between(0, PLAY_DAYS - 1)).getTime() + between(0, 59) * 60_000,
      ),
    };
  }).filter((p) => p.playedAt.getTime() <= Date.now()); // nothing in the future (today's evening)
  await prisma.play.createMany({ data: plays });

  // Daily rollup and play counts computed from exactly those plays.
  const daily = new Map<string, { plays: number; listeners: Set<string> }>();
  const totals = new Map<string, number>();
  for (const p of plays) {
    const key = `${p.trackId}|${jakartaDateKey(p.playedAt)}`;
    const day = daily.get(key) ?? { plays: 0, listeners: new Set<string>() };
    day.plays++;
    day.listeners.add(p.listenerKey);
    daily.set(key, day);
    totals.set(p.trackId, (totals.get(p.trackId) ?? 0) + 1);
  }
  await prisma.trackDailyStat.createMany({
    data: [...daily].map(([key, d]) => {
      const [trackId, date] = key.split('|');
      return {
        trackId,
        date: dateKeyToDate(date),
        plays: d.plays,
        uniqueListeners: d.listeners.size,
      };
    }),
  });
  for (const [trackId, playCount] of totals)
    await prisma.track.update({ where: { id: trackId }, data: { playCount } });

  // Give Pita Kaset overlapping & distinct signals so the seeded Blend has a meaningful match score.
  await prisma.trackLike.createMany({
    data: [0, 5, 10, 14].map((i, n) => ({
      userId: artistUser.id,
      trackId: publicTracks[i].id,
      createdAt: daysAgo(1 + n * 3),
    })),
    skipDuplicates: true,
  });
  await prisma.follow.createMany({
    data: [{ userId: artistUser.id, artistId: reel.id, createdAt: daysAgo(9) }],
    skipDuplicates: true,
  });
  const artistPlays = [0, 0, 5, 5, 6, 10, 11, 14, 15, 16, 1, 7].map((i, n) => {
    const track = publicTracks[i];
    return {
      trackId: track.id,
      userId: artistUser.id,
      listenerKey: `u:${artistUser.id}`,
      listenedSec: Math.min(35, track.durationSec),
      playedAt: daysAgo(1 + (n % 10)),
    };
  });
  await prisma.play.createMany({ data: artistPlays });

  // Active seeded Blend computed directly through the real BlendEngineService.
  const blendEngine = new BlendEngineService(
    prisma as unknown as ConstructorParameters<typeof BlendEngineService>[0],
  );
  const now = new Date();
  const computed = await blendEngine.computeBlend(
    [listener.id, artistUser.id],
    now,
  );
  const blend = await prisma.blend.create({
    data: {
      title: 'Demo Listener + Pita Kaset',
      colorA: '#E4572E',
      colorB: '#2E86AB',
      status: 'ACTIVE',
      matchScore: computed.matchScore,
      insights: computed.insights,
      createdById: listener.id,
      lastRefreshedAt: now,
      members: {
        create: [
          { userId: listener.id, status: 'JOINED', joinedAt: daysAgo(5) },
          {
            userId: artistUser.id,
            status: 'JOINED',
            invitedById: listener.id,
            joinedAt: daysAgo(4),
          },
        ],
      },
      entries: {
        create: computed.tracks.map((t, position) => ({
          trackId: t.trackId,
          position,
          reason: t.reason,
          matchedUserIds: t.matchedUserIds,
          score: t.score,
        })),
      },
    },
  });

  console.log(
    `Seeded: 4 users, ${published.length + 3} albums, ${codeCounter} tracks, 1 mixtape, 1 blend (${blend.matchScore}% match), ${plays.length + artistPlays.length} plays.\n` +
      'Accounts: admin@ritmo.local (SEED_ADMIN_PASSWORD), artist@ritmo.local / artist2@ritmo.local (Artist#12345), listener@ritmo.local (Listener#12345)',
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
