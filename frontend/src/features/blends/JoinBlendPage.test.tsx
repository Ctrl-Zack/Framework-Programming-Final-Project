import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/client';
import { blendsApi } from '@/api/endpoints/blends';
import type { BlendDetail, BlendInvitePreview, Me } from '@/api/types';
import { useAuthStore } from '@/stores/auth';
import { JoinBlendPage } from './JoinBlendPage';

const preview: BlendInvitePreview = {
  blendId: 'b1',
  title: 'Alice + Bob',
  colorA: '#E4572E',
  colorB: '#2E86AB',
  status: 'PENDING',
  members: [{ id: 'u1', username: 'alice', displayName: 'Alice', avatarUrl: null }],
  invitedBy: { id: 'u1', username: 'alice', displayName: 'Alice', avatarUrl: null },
  alreadyMember: false,
  isFull: false,
  expiresAt: '2026-12-27T00:00:00Z',
};

function renderJoin() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={['/blend/join/abc123']}>
        <Routes>
          <Route path="/blend/join/:code" element={<JoinBlendPage />} />
          <Route path="/blend/:id" element={<h1>Blend opened</h1>} />
          <Route path="/login" element={<h1>Login page</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('JoinBlendPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      status: 'authenticated',
      accessToken: 'tok',
      user: { id: 'u2', username: 'bob', displayName: 'Bob', role: 'LISTENER' } as Me,
    });
  });

  it('previews invite and joins Blend', async () => {
    vi.spyOn(blendsApi, 'previewInvite').mockResolvedValue(preview);
    const join = vi
      .spyOn(blendsApi, 'joinByCode')
      .mockResolvedValue({ id: 'b1', title: 'Alice + Bob' } as BlendDetail);

    renderJoin();
    expect(await screen.findByRole('heading', { name: 'Alice + Bob' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Join Blend' }));
    expect(join).toHaveBeenCalledWith('abc123');
    expect(await screen.findByRole('heading', { name: 'Blend opened' })).toBeInTheDocument();
  });

  it('handles alreadyMember, isFull, and expired links', async () => {
    vi.spyOn(blendsApi, 'previewInvite').mockResolvedValueOnce({ ...preview, alreadyMember: true });
    const { unmount } = renderJoin();
    expect(await screen.findByRole('link', { name: 'Open Blend' })).toHaveAttribute(
      'href',
      '/blend/b1',
    );
    unmount();

    vi.spyOn(blendsApi, 'previewInvite').mockResolvedValueOnce({ ...preview, isFull: true });
    const u2 = renderJoin();
    expect(await screen.findByText(/maximum of 10 members/)).toBeInTheDocument();
    u2.unmount();

    vi.spyOn(blendsApi, 'previewInvite').mockRejectedValueOnce(new ApiError(410, 'Expired'));
    renderJoin();
    expect(await screen.findByText('Invite link expired')).toBeInTheDocument();
  });
});
