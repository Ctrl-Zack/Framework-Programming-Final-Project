import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Artwork } from './Artwork';

describe('Artwork', () => {
  it('shows the image, hidden from screen readers (alt="")', () => {
    const { container } = render(<Artwork src="/uploads/images/a.webp" name="Side A" />);
    const img = container.querySelector('img')!;
    expect(img).toHaveAttribute('src', '/uploads/images/a.webp');
    expect(img).toHaveAttribute('alt', '');
  });

  it('without an image shows the first letter on the item colour', () => {
    const { container } = render(<Artwork src={null} name="rain loop" color="#1B998B" />);
    const fallback = container.firstElementChild as HTMLElement;
    expect(fallback).toHaveAttribute('aria-hidden', 'true');
    expect(fallback).toHaveTextContent('r');
    expect(fallback.style.backgroundColor).toBe('rgb(27, 153, 139)');
  });

  it('round artwork for people', () => {
    const { container } = render(<Artwork src={null} name="Sari" shape="round" />);
    expect(container.firstElementChild).toHaveClass('rounded-full');
  });
});
