import { render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useLiteStore } from '@/stores/lite';
import { Tape } from './Tape';

// Stands in for the 3D view; it is rendered only when the lazy 3D code has loaded.
const rendered3D = vi.hoisted(() => vi.fn());
vi.mock('@/three/TapeView', () => ({
  default: () => {
    rendered3D();
    return null;
  },
}));

const renderTape = () =>
  render(<Tape color="#e4572e" style="CHROME" title="Side A" artistName="Pita Kaset" />);
const setLite = (choice: boolean) =>
  useLiteStore.setState({ webgl: true, failed: false, choice, reducedMotion: false });
// Lets the lazy import settle, so "not rendered" means never, not "not yet".
const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

describe('Tape', () => {
  beforeEach(() => rendered3D.mockClear());

  it('in full mode loads and shows the 3D view', async () => {
    setLite(false);
    renderTape();
    await waitFor(() => expect(rendered3D).toHaveBeenCalled());
  });

  it('in Lite mode shows the 2D cassette and never the 3D view', async () => {
    setLite(true);
    const { container } = renderTape();
    await settle();
    expect(container.querySelector('svg')).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    expect(rendered3D).not.toHaveBeenCalled();
  });
});
