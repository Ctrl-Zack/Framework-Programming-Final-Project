-- CreateEnum
CREATE TYPE "BlendStatus" AS ENUM ('PENDING', 'ACTIVE');

-- CreateEnum
CREATE TYPE "BlendMemberStatus" AS ENUM ('INVITED', 'JOINED');

-- CreateEnum
CREATE TYPE "BlendTrackReason" AS ENUM ('SHARED_FAVORITE', 'FROM_MEMBER', 'DISCOVERY');

-- CreateTable
CREATE TABLE "Blend" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "customTitle" BOOLEAN NOT NULL DEFAULT false,
    "colorA" TEXT NOT NULL DEFAULT '#E4572E',
    "colorB" TEXT NOT NULL DEFAULT '#2E86AB',
    "status" "BlendStatus" NOT NULL DEFAULT 'PENDING',
    "matchScore" INTEGER,
    "insights" JSONB,
    "createdById" TEXT,
    "lastRefreshedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Blend_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlendMember" (
    "blendId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "BlendMemberStatus" NOT NULL DEFAULT 'JOINED',
    "invitedById" TEXT,
    "invitedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "joinedAt" TIMESTAMP(3),

    CONSTRAINT "BlendMember_pkey" PRIMARY KEY ("blendId","userId")
);

-- CreateTable
CREATE TABLE "BlendTrack" (
    "id" TEXT NOT NULL,
    "blendId" TEXT NOT NULL,
    "trackId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "reason" "BlendTrackReason" NOT NULL,
    "matchedUserIds" TEXT[],
    "score" DOUBLE PRECISION NOT NULL,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BlendTrack_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlendInvite" (
    "id" TEXT NOT NULL,
    "blendId" TEXT NOT NULL,
    "createdById" TEXT,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BlendInvite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Blend_status_idx" ON "Blend"("status");

-- CreateIndex
CREATE INDEX "BlendMember_userId_status_idx" ON "BlendMember"("userId", "status");

-- CreateIndex
CREATE INDEX "BlendTrack_blendId_position_idx" ON "BlendTrack"("blendId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "BlendInvite_codeHash_key" ON "BlendInvite"("codeHash");

-- CreateIndex
CREATE INDEX "BlendInvite_blendId_idx" ON "BlendInvite"("blendId");

-- AddForeignKey
ALTER TABLE "Blend" ADD CONSTRAINT "Blend_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlendMember" ADD CONSTRAINT "BlendMember_blendId_fkey" FOREIGN KEY ("blendId") REFERENCES "Blend"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlendMember" ADD CONSTRAINT "BlendMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlendMember" ADD CONSTRAINT "BlendMember_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlendTrack" ADD CONSTRAINT "BlendTrack_blendId_fkey" FOREIGN KEY ("blendId") REFERENCES "Blend"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlendTrack" ADD CONSTRAINT "BlendTrack_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "Track"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlendInvite" ADD CONSTRAINT "BlendInvite_blendId_fkey" FOREIGN KEY ("blendId") REFERENCES "Blend"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlendInvite" ADD CONSTRAINT "BlendInvite_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
