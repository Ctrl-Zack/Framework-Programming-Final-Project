import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PlaylistDetail } from '@/api/types';
import { MixtapeForm } from './MixtapeFormDialog';

const mixtape = {
  id: 'mix-1',
  title: 'Road trip',
  description: null,
  visibility: 'PRIVATE',
  cassetteColor: '#2E86AB',
  allowDuplicates: false,
} as PlaylistDetail;

const renderForm = (onDraft = vi.fn(), onCancel = vi.fn()) => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MixtapeForm mixtape={mixtape} onSaved={() => {}} onCancel={onCancel} onDraft={onDraft} />
    </QueryClientProvider>,
  );
  return { onDraft, onCancel };
};

describe('MixtapeForm', () => {
  it('reports the title and colour as they change, for the live artwork', () => {
    const { onDraft } = renderForm();
    expect(onDraft).toHaveBeenLastCalledWith({ title: 'Road trip', color: '#2E86AB' });
    fireEvent.input(screen.getByLabelText('Title'), { target: { value: 'Night drive ' } });
    expect(onDraft).toHaveBeenLastCalledWith({ title: 'Night drive', color: '#2E86AB' });
    fireEvent.click(screen.getByRole('radio', { name: 'Purple' }));
    expect(onDraft).toHaveBeenLastCalledWith({ title: 'Night drive', color: '#6C4AB6' });
  });

  it('Cancel leaves without saving', () => {
    const { onCancel } = renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
  });
});
