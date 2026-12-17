// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { InputPanel } from '../InputPanel';
import { REGIONS } from '../../data/regions';
import { DEFAULT_INPUT } from '../../lib/defaults';

describe('InputPanel', () => {
  it('renders only the tiers the region provides', () => {
    render(
      <InputPanel
        value={{ ...DEFAULT_INPUT, regionId: 'sh' }}
        onChange={vi.fn()}
        regions={REGIONS}
      />,
    );
    expect(screen.getByRole('button', { name: '60%' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '70%' })).not.toBeInTheDocument();
  });

  it('switches region and keeps the tier valid', async () => {
    const onChange = vi.fn();
    render(<InputPanel value={DEFAULT_INPUT} onChange={onChange} regions={REGIONS} />);
    await userEvent.selectOptions(screen.getByLabelText('参保地'), 'sh');
    expect(onChange).toHaveBeenCalledWith({ regionId: 'sh', ratio: 0.6 });
  });

  it('recomputes monthly payment when the tier changes', async () => {
    const onChange = vi.fn();
    render(<InputPanel value={DEFAULT_INPUT} onChange={onChange} regions={REGIONS} />);
    await userEvent.click(screen.getByRole('button', { name: '100%' }));
    expect(onChange).toHaveBeenCalledWith({ ratio: 1, monthlyPayment: 7555 * 0.2 });
  });

  it('clamps past and future ratios when switching regions', async () => {
    const onChange = vi.fn();
    render(
      <InputPanel
        value={{ ...DEFAULT_INPUT, pastRatio: 0.9, futureRatio: 0.9, ratio: 0.9 }}
        onChange={onChange}
        regions={REGIONS}
      />,
    );
    await userEvent.selectOptions(screen.getByLabelText('参保地'), 'sh');
    expect(onChange).toHaveBeenCalledWith({
      regionId: 'sh',
      ratio: 0.6,
      pastRatio: 0.6,
      futureRatio: 0.6,
    });
  });

  it('shows the current contribution base and the 100% base', () => {
    render(<InputPanel value={DEFAULT_INPUT} onChange={vi.fn()} regions={REGIONS} />);
    const base = screen.getByText(/当前缴费基数/);
    expect(base).toHaveTextContent('4,533');
    expect(base).toHaveTextContent('7,555');
  });

  it('updates the retirement age field when birth changes', () => {
    const { rerender } = render(
      <InputPanel value={{ ...DEFAULT_INPUT, birth: '1988-03' }} onChange={vi.fn()} regions={REGIONS} />,
    );
    const before = (screen.getByLabelText(/退休年龄/) as HTMLInputElement).value;
    rerender(
      <InputPanel value={{ ...DEFAULT_INPUT, birth: '1975-06' }} onChange={vi.fn()} regions={REGIONS} />,
    );
    const after = (screen.getByLabelText(/退休年龄/) as HTMLInputElement).value;
    expect(after).not.toBe(before);
  });

  it('reveals advanced assumptions on demand', async () => {
    render(<InputPanel value={DEFAULT_INPUT} onChange={vi.fn()} regions={REGIONS} />);
    expect(screen.queryByLabelText('计发基数年增长')).not.toBeInTheDocument();
    await userEvent.click(screen.getByText('高级假设'));
    expect(screen.getByLabelText('计发基数年增长')).toBeInTheDocument();
  });
});
