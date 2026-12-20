import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PEAK_COUNT } from '@/lib/peaks';
import { WaveformScrubber } from './WaveformScrubber';

const samplePeaks = (value = 60) => Array.from({ length: PEAK_COUNT }, () => value);

describe('WaveformScrubber', () => {
  it('renders 100 unplayed and 100 played bars and tracks progress with clipPath', () => {
    render(
      <WaveformScrubber peaks={samplePeaks()} currentTime={30} duration={120} onSeek={vi.fn()} />,
    );

    const unplayed = screen.getByTestId('waveform-unplayed');
    const played = screen.getByTestId('waveform-played');
    expect(unplayed.querySelectorAll('rect')).toHaveLength(PEAK_COUNT);
    expect(played.querySelectorAll('rect')).toHaveLength(PEAK_COUNT);

    const clipRect = played.ownerDocument.querySelector('clipPath rect');
    expect(clipRect).toHaveAttribute('width', '75');
  });

  it('exposes aria attributes and calls onSeek when the range value changes', () => {
    const onSeek = vi.fn();
    render(
      <WaveformScrubber peaks={samplePeaks()} currentTime={42} duration={120} onSeek={onSeek} />,
    );

    const slider = screen.getByRole('slider', { name: 'Seek' });
    expect(slider).toHaveAttribute('aria-valuenow', '42');
    expect(slider).toHaveAttribute('aria-valuetext', '0:42 of 2:00');

    fireEvent.change(slider, { target: { value: '75' } });
    expect(onSeek).toHaveBeenCalledWith(75);
  });

  it('shows a preview marker and dims bars past 30 s when previewOnly is true', () => {
    render(
      <WaveformScrubber
        peaks={samplePeaks()}
        currentTime={10}
        duration={120}
        previewOnly
        onSeek={vi.fn()}
      />,
    );

    expect(screen.getByTestId('waveform-preview-marker')).toHaveAttribute('x1', '75');
    const bars = screen.getByTestId('waveform-unplayed').querySelectorAll('rect');
    expect(bars[0]).toHaveAttribute('fill-opacity', '0.35');
    expect(bars[99]).toHaveAttribute('fill-opacity', '0.14');
  });

  it('keeps the whole track as the timeline for a guest whose stream stops at 30 s', () => {
    render(
      <WaveformScrubber
        peaks={samplePeaks()}
        currentTime={15}
        duration={30}
        trackDurationSec={120}
        previewOnly
        onSeek={vi.fn()}
      />,
    );

    expect(screen.getByTestId('waveform-preview-marker')).toHaveAttribute('x1', '75');
    expect(document.querySelector('clipPath rect')).toHaveAttribute('width', '37.5');
    const slider = screen.getByRole('slider', { name: 'Seek' });
    expect(slider).toHaveAttribute('max', '120');
    expect(slider).toHaveAttribute('aria-valuetext', '0:15 of 2:00');
  });

  it('falls back to the plain Slider when peaks are missing or invalid length', () => {
    const { rerender } = render(
      <WaveformScrubber peaks={null} currentTime={12} duration={120} onSeek={vi.fn()} />,
    );

    expect(screen.queryByTestId('waveform-unplayed')).not.toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Seek' })).toBeInTheDocument();

    rerender(
      <WaveformScrubber peaks={[10, 20, 30]} currentTime={12} duration={120} onSeek={vi.fn()} />,
    );
    expect(screen.queryByTestId('waveform-unplayed')).not.toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Seek' })).toBeInTheDocument();
  });
});
