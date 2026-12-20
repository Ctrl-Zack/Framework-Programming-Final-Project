import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Pencil } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { IconButton } from './IconButton';

describe('IconButton', () => {
  it('is named by its label, shows it as a tooltip on focus, and clicks through', async () => {
    const onClick = vi.fn();
    render(
      <TooltipProvider>
        <IconButton label="Edit Rain Loop" onClick={onClick}>
          <Pencil />
        </IconButton>
      </TooltipProvider>,
    );
    const button = screen.getByRole('button', { name: 'Edit Rain Loop' });
    await userEvent.tab();
    expect(button).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Edit Rain Loop');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });
});
