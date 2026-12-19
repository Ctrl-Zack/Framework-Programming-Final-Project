import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/Button';
import { MemoryRouter } from 'react-router';
import { GlassButton } from './GlassButton';
import { GlassLink } from './GlassLink';
import { GlassTabs } from './GlassTabs';
import { GlassSegmented } from './GlassSegmented';
import { GlassSlider } from './GlassSlider';
import { GlassSwitch } from './GlassSwitch';

/*
 * The vendor module is mocked for every test (test/setup.ts), so no lg-* element is registered.
 * These stand-ins have the public API the wrappers rely on (the library's own docs): `checked`
 * and `value` follow their attributes, and the elements fire change / input like the native
 * inputs inside them. The wrappers are tested against that contract; Playwright runs the real
 * elements.
 */
beforeAll(() => {
  customElements.define(
    'lg-switch',
    class extends HTMLElement {
      get checked() {
        return this.hasAttribute('checked');
      }
      set checked(v: boolean) {
        this.toggleAttribute('checked', v);
      }
    },
  );
  customElements.define(
    'lg-slider',
    class extends HTMLElement {
      get value() {
        return Number(this.getAttribute('value'));
      }
      set value(v: number) {
        this.setAttribute('value', String(v));
      }
    },
  );
  customElements.define(
    'lg-segmented',
    class extends HTMLElement {
      get value() {
        return this.querySelector('[aria-checked="true"]')?.getAttribute('value') ?? '';
      }
      set value(v: string) {
        for (const b of this.querySelectorAll('button')) {
          b.setAttribute('aria-checked', String(b.getAttribute('value') === v));
        }
      }
    },
  );
});

/** The user flips the switch: the element changes, then reports it. */
function flip(element: Element, checked: boolean) {
  element.toggleAttribute('checked', checked);
  element.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('GlassButton', () => {
  it('is a real button with the glass behind its label, and clicks pass through', async () => {
    const onClick = vi.fn();
    render(<GlassButton onClick={onClick}>Play</GlassButton>);
    const button = screen.getByRole('button', { name: 'Play' });
    // The surface's span comes first (empty in tests), the label after it, above the glass.
    expect(button.children).toHaveLength(2);
    expect(button.firstElementChild).toBeEmptyDOMElement();
    expect(button.lastElementChild).toHaveTextContent('Play');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('does nothing while disabled', async () => {
    const onClick = vi.fn();
    render(
      <GlassButton disabled onClick={onClick}>
        Play
      </GlassButton>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Button', () => {
  it('still submits its form by default, as a native button does', async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button>Save</Button>
      </form>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('is busy and disabled while loading, in every variant', () => {
    render(
      <>
        <Button loading>Save</Button>
        <Button variant="danger" loading>
          Delete
        </Button>
      </>,
    );
    for (const button of screen.getAllByRole('button', { name: 'Please wait…' })) {
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute('aria-busy', 'true');
    }
  });

  it('every variant is the same glass, told apart by tint', () => {
    render(
      <>
        <Button>Play</Button>
        <Button variant="ghost">Save</Button>
        <Button variant="danger">Delete</Button>
      </>,
    );
    const tones = ['Play', 'Save', 'Delete'].map((name) => {
      const button = screen.getByRole('button', { name });
      expect(button).toHaveClass('glass-control');
      expect(button.firstElementChild).toHaveClass('lg-surface'); // the glass body
      return button.getAttribute('data-tone');
    });
    expect(tones).toEqual(['primary', 'clear', 'danger']);
  });
});

describe('GlassLink', () => {
  it('is a real link with a glass body and its tone', () => {
    render(
      <MemoryRouter>
        <GlassLink to="/register" tone="primary">
          Sign up
        </GlassLink>
      </MemoryRouter>,
    );
    const link = screen.getByRole('link', { name: 'Sign up' });
    expect(link).toHaveAttribute('href', '/register');
    expect(link).toHaveAttribute('data-tone', 'primary');
    expect(link.firstElementChild).toHaveClass('lg-surface');
  });
});

describe('GlassTabs', () => {
  const tabs = (current: string) =>
    ['Dashboard', 'Releases'].map((label) => ({
      to: `/${label.toLowerCase()}`,
      label,
      current: label === current,
    }));

  it('keeps links for navigation and puts one glass lens on the track', () => {
    render(
      <MemoryRouter>
        <GlassTabs label="Studio" tabs={tabs('Releases')} />
      </MemoryRouter>,
    );
    const nav = screen.getByRole('navigation', { name: 'Studio' });
    expect(screen.getByRole('link', { name: 'Releases' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
    // One lens for the whole track (it slides), not one per link.
    expect(nav.querySelectorAll('.lg-surface')).toHaveLength(1);
    expect(nav.querySelector('a .lg-surface')).toBeNull();
  });

  it('keeps the same lens when the current tab changes, so it can slide', () => {
    const { rerender } = render(
      <MemoryRouter>
        <GlassTabs label="Studio" tabs={tabs('Releases')} />
      </MemoryRouter>,
    );
    const nav = screen.getByRole('navigation', { name: 'Studio' });
    const lens = nav.querySelector('.lg-surface');
    rerender(
      <MemoryRouter>
        <GlassTabs label="Studio" tabs={tabs('Dashboard')} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
    expect(nav.querySelector('.lg-surface')).toBe(lens);
  });
});

describe('GlassSwitch', () => {
  it('starts at the value it is given and names itself with the label', () => {
    const { container } = render(<GlassSwitch label="Lite mode" checked onChange={() => {}} />);
    const element = container.querySelector('lg-switch')!;
    expect(element).toHaveAttribute('checked');
    expect(element).toHaveAttribute('aria-label', 'Lite mode');
  });

  it('reports a flip with the new value', () => {
    const onChange = vi.fn();
    const { container } = render(
      <GlassSwitch label="Lite mode" checked={false} onChange={onChange} />,
    );
    flip(container.querySelector('lg-switch')!, true);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('goes back when the parent keeps the old value', () => {
    const { container } = render(
      <GlassSwitch label="Lite mode" checked={false} onChange={() => {}} />,
    );
    const element = container.querySelector('lg-switch')!;
    flip(element, true);
    // The parent re-renders with checked={false} still (it refused the change):
    render(<GlassSwitch label="Lite mode" checked={false} onChange={() => {}} />, {
      container,
    });
    expect(element).not.toHaveAttribute('checked');
  });

  it('passes disabled on', () => {
    const { container } = render(
      <GlassSwitch label="Lite mode" checked={false} onChange={() => {}} disabled />,
    );
    expect(container.querySelector('lg-switch')).toHaveAttribute('disabled');
  });
});

describe('GlassSlider', () => {
  it('starts at the value it is given, with its range and name', () => {
    const { container } = render(
      <GlassSlider label="Volume" value={40} min={0} max={100} step={5} onChange={() => {}} />,
    );
    const element = container.querySelector('lg-slider')!;
    expect(element).toHaveAttribute('value', '40');
    expect(element).toHaveAttribute('label', 'Volume');
    expect(element).toHaveAttribute('step', '5');
  });

  it('reports each move with the new number', () => {
    const onChange = vi.fn();
    const { container } = render(<GlassSlider label="Volume" value={40} onChange={onChange} />);
    const element = container.querySelector('lg-slider')!;
    element.setAttribute('value', '55');
    element.dispatchEvent(new Event('input', { bubbles: true }));
    expect(onChange).toHaveBeenCalledWith(55);
  });

  it('follows a new value from outside', () => {
    const { container, rerender } = render(
      <GlassSlider label="Volume" value={40} onChange={() => {}} />,
    );
    rerender(<GlassSlider label="Volume" value={70} onChange={() => {}} />);
    expect(container.querySelector('lg-slider')).toHaveAttribute('value', '70');
  });
});

describe('GlassSegmented', () => {
  const options = [
    { value: '7', label: '7 days' },
    { value: '30', label: '30 days' },
  ];

  it('marks the chosen option and names the group', () => {
    const { container } = render(
      <GlassSegmented label="Chart range" options={options} value="30" onChange={() => {}} />,
    );
    expect(container.querySelector('lg-segmented')).toHaveAttribute('aria-label', 'Chart range');
    expect(screen.getByText('30 days')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('7 days')).toHaveAttribute('aria-checked', 'false');
  });

  it('reports the value of a new choice', () => {
    const onChange = vi.fn();
    const { container } = render(
      <GlassSegmented label="Chart range" options={options} value="30" onChange={onChange} />,
    );
    container
      .querySelector('lg-segmented')!
      .dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { value: '7' } }));
    expect(onChange).toHaveBeenCalledWith('7');
  });

  it('moves to a value set from outside', () => {
    const { rerender } = render(
      <GlassSegmented label="Chart range" options={options} value="30" onChange={() => {}} />,
    );
    rerender(
      <GlassSegmented label="Chart range" options={options} value="7" onChange={() => {}} />,
    );
    expect(screen.getByText('7 days')).toHaveAttribute('aria-checked', 'true');
  });
});
