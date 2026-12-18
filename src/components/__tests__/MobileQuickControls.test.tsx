// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MobileQuickControls } from '../MobileQuickControls';
import { calculate } from '../../core/calc';
import { REGIONS } from '../../data/regions';
import { DEFAULT_INPUT } from '../../lib/defaults';

const result = calculate(DEFAULT_INPUT, REGIONS);

describe('MobileQuickControls', () => {
  it('changes the tier and shows the live result', async () => {
    const onChange = vi.fn();
    render(
      <MobileQuickControls
        input={DEFAULT_INPUT}
        region={REGIONS.ln}
        result={result}
        onChange={onChange}
        onOpenFull={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: '100%' }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ ratio: 1 }));
    expect(screen.getByText(/月领/)).toBeInTheDocument();
  });

  it('opens the full parameter panel', async () => {
    const onOpenFull = vi.fn();
    render(
      <MobileQuickControls
        input={DEFAULT_INPUT}
        region={REGIONS.ln}
        result={result}
        onChange={vi.fn()}
        onOpenFull={onOpenFull}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: '更多参数' }));
    expect(onOpenFull).toHaveBeenCalled();
  });
});
