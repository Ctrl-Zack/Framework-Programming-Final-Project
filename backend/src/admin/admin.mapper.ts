import {
  Prisma,
  ReleaseStatus,
  ReportReason,
  ReportStatus,
  ReportTarget,
  Role,
} from '@prisma/client';
import { toUserRef, UserRef } from '../users/users.mapper';

export type Report = {
  id: string;
  targetType: ReportTarget;
  targetId: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  reporter: UserRef;
  resolver: UserRef | null;
  resolutionNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
};
export type AdminUser = UserRef & {
  email: string;
  role: Role;
  emailVerified: boolean;
  suspended: boolean;
  createdAt: string;
};
export type PlatformStats = {
  usersByRole: Record<Role, number>;
  albumsByStatus: Record<ReleaseStatus, number>;
  openReports: number;
  playsToday: number;
};

const userRefInclude = { include: { avatar: true } } as const;
export const reportInclude = {
  reporter: userRefInclude,
  resolver: userRefInclude,
} satisfies Prisma.ReportInclude;
type ReportRow = Prisma.ReportGetPayload<{ include: typeof reportInclude }>;

export function toReport(r: ReportRow): Report {
  return {
    id: r.id,
    targetType: r.targetType,
    targetId: r.targetId,
    reason: r.reason,
    details: r.details,
    status: r.status,
    reporter: toUserRef(r.reporter),
    resolver: r.resolver ? toUserRef(r.resolver) : null,
    resolutionNote: r.resolutionNote,
    createdAt: r.createdAt.toISOString(),
    resolvedAt: r.resolvedAt?.toISOString() ?? null,
  };
}

export const adminUserInclude = { avatar: true } satisfies Prisma.UserInclude;
type AdminUserRow = Prisma.UserGetPayload<{ include: typeof adminUserInclude }>;

/** Never the password hash or lockout fields. */
export function toAdminUser(u: AdminUserRow): AdminUser {
  return {
    ...toUserRef(u),
    email: u.email,
    role: u.role,
    emailVerified: u.emailVerifiedAt !== null,
    suspended: u.suspendedAt !== null,
    createdAt: u.createdAt.toISOString(),
  };
}
