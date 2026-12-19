import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ApiError } from '@/api/client';
import { QueryState } from './QueryState';
import { TrackListSkeleton } from './Skeleton';

describe('QueryState', () => {
  it('while loading shows the skeleton and still announces what is loading', () => {
    const { container } = render(
      <QueryState
        isPending
        error={null}
        what="history"
        skeleton={<TrackListSkeleton rows={3} />}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Loading history…');
    // The placeholder shapes are hidden from screen readers.
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(0);
  });

  it('without a skeleton falls back to the loading text', () => {
    render(<QueryState isPending error={null} what="history" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading history…');
  });

  it('shows "not found" for a 404 and the message for other errors', () => {
    const { rerender } = render(
      <QueryState isPending={false} error={new ApiError(404, 'Album not found')} what="album" />,
    );
    expect(screen.getByRole('heading', { name: 'Not found' })).toBeInTheDocument();
    rerender(<QueryState isPending={false} error={new ApiError(500, 'Boom')} what="album" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the album. Boom');
  });
});
