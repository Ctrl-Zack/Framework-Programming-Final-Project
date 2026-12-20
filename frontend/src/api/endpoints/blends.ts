import { request } from '../client';
import type {
  BlendDetail,
  BlendInvitePreview,
  BlendPendingInvite,
  BlendSummary,
  CreateBlendInviteResult,
  CreateBlendResult,
  Paginated,
  PlaylistDetail,
} from '../types';
import { toQuery } from './browse';

export type CreateBlendBody = {
  title?: string;
  inviteUsername?: string;
  createLink?: boolean;
};

export type CreateBlendInviteBody = {
  username?: string;
  revokePrevious?: boolean;
};

export const blendsApi = {
  create: (body: CreateBlendBody) => request<CreateBlendResult>('POST', '/blends', { body }),
  mine: (page = 1, limit = 20) =>
    request<Paginated<BlendSummary>>('GET', `/me/blends${toQuery({ page, limit })}`),
  get: (id: string) => request<BlendDetail>('GET', `/blends/${id}`),
  update: (id: string, title: string) =>
    request<BlendDetail>('PATCH', `/blends/${id}`, { body: { title } }),
  createInvite: (id: string, body: CreateBlendInviteBody) =>
    request<CreateBlendInviteResult>('POST', `/blends/${id}/invites`, { body }),
  previewInvite: (code: string) =>
    request<BlendInvitePreview>('GET', `/blends/invites/${encodeURIComponent(code)}`),
  joinByCode: (code: string) =>
    request<BlendDetail>('POST', `/blends/invites/${encodeURIComponent(code)}/join`),
  pendingInvites: () => request<BlendPendingInvite[]>('GET', '/me/blend-invites'),
  acceptInvite: (blendId: string) =>
    request<BlendDetail>('POST', `/me/blend-invites/${blendId}/accept`),
  declineInvite: (blendId: string) => request<void>('POST', `/me/blend-invites/${blendId}/decline`),
  refresh: (id: string) => request<BlendDetail>('POST', `/blends/${id}/refresh`),
  exportMixtape: (id: string) => request<PlaylistDetail>('POST', `/blends/${id}/export-mixtape`),
  leave: (id: string) => request<void>('DELETE', `/blends/${id}/members/me`),
};
