import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { blendsApi } from '@/api/endpoints/blends';
import type { BlendDetail } from '@/api/types';
import { CreateBlendDialog } from './CreateBlendDialog';

vi.mock('@/lib/toast', () => ({ toast: vi.fn() }));

describe('CreateBlendDialog', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('creates a Blend and shows the shareable invite link', async () => {
    const create = vi.spyOn(blendsApi, 'create').mockResolvedValue({
      blend: { id: 'b-new', title: 'Weekend Drive' } as BlendDetail,
      invite: { code: 'secretCode123', expiresAt: '2026-12-27T00:00:00Z' },
    });

    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <CreateBlendDialog open onClose={vi.fn()} />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const dialog = screen.getByRole('dialog', { name: 'New Blend' });
    await userEvent.type(within(dialog).getByLabelText('Title (optional)'), 'Weekend Drive');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create Blend' }));

    expect(create).toHaveBeenCalledWith({ title: 'Weekend Drive', createLink: true });
    const linkInput = await screen.findByLabelText('Invite link');
    expect(linkInput).toHaveValue(`${window.location.origin}/blend/join/secretCode123`);
  });
});
