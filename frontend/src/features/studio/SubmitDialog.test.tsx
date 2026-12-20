import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/client';
import { studioApi } from '@/api/endpoints/studio';
import type { AlbumDetail } from '@/api/types';
import { SubmitDialog } from './AlbumEditorPage';

const album = { id: 'al1', title: 'Signal Tapes' } as AlbumDetail;

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open submit</button>
      <SubmitDialog album={album} open={open} onClose={() => setOpen(false)} onDone={vi.fn()} />
    </>
  );
}

describe('SubmitDialog', () => {
  it('opens clean again after a refused submit: no old checklist, box unticked', async () => {
    vi.spyOn(studioApi, 'submit').mockRejectedValueOnce(
      new ApiError(422, ['Cover image is missing', 'Album has no tracks']),
    );
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <Harness />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Open submit' }));
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    expect(await screen.findByText('Cover image is missing')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'Open submit' }));
    expect(screen.queryByText('Cover image is missing')).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  });
});
