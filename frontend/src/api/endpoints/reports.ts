import { request } from '../client';
import type { Report } from '../types';

export type ReportTarget = Report['targetType'];
export type ReportReason = Report['reason'];

export const reportsApi = {
  create: (body: {
    targetType: ReportTarget;
    targetId: string;
    reason: ReportReason;
    details?: string;
  }) => request<Report>('POST', '/reports', { body }),
};
