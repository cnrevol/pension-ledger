// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ResultPanel } from '../ResultPanel';
import { calculate } from '../../core/calc';
import { REGIONS } from '../../data/regions';
import { DEFAULT_INPUT } from '../../lib/defaults';

const base = {
  ...DEFAULT_INPUT,
  birth: '1966-01',
  paidYears: 30,
  accountBalance: 130550.4,
  futureYears: 0,
  assumptions: { baseGrowth: 0, accountRate: 0, pensionAdjust: 0 },
  today: '2026-01-01',
};

describe('ResultPanel', () => {
  it('shows the headline, breakdown and recovery labels', () => {
    const result = calculate(base, REGIONS);
    render(<ResultPanel result={result} onShare={vi.fn()} />);
    expect(screen.getByText('2,752')).toBeInTheDocument();
    expect(screen.getByTestId('breakdown')).toHaveTextContent('1,813');
    expect(screen.getByTestId('breakdown')).toHaveTextContent('939');
    expect(screen.getByText(/缴费回收/)).toBeInTheDocument();
  });

  it('hides pooled and total recovery lines for employees', () => {
    const result = calculate({ ...base, identity: 'employee' }, REGIONS);
    render(<ResultPanel result={result} onShare={vi.fn()} />);
    expect(screen.queryByText(/统筹回收/)).not.toBeInTheDocument();
    expect(screen.getByText(/个人缴费.*可继承/)).toBeInTheDocument();
  });

  it('shows the qualification card when years are short', () => {
    const result = calculate({ ...base, birth: '1970-01', paidYears: 5, futureYears: 5 }, REGIONS);
    render(<ResultPanel result={result} onShare={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent('最低');
  });

  it('calls onShare from the share button', async () => {
    const onShare = vi.fn();
    render(<ResultPanel result={calculate(base, REGIONS)} onShare={onShare} />);
    await userEvent.click(screen.getByRole('button', { name: /生成.*卡片/ }));
    expect(onShare).toHaveBeenCalled();
  });

  it('does not print a pension when qualification is impossible', () => {
    const result = calculate({ ...base, paidYears: 1, futureYears: 1 }, REGIONS);
    render(<ResultPanel result={result} onShare={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent('无法按月领取');
    expect(screen.queryByText('每月养老金')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /生成.*卡片/ })).not.toBeInTheDocument();
  });

  it('renders a clamped-payment warning', () => {
    const result = calculate({ ...base, monthlyPayment: 999999 }, REGIONS);
    render(<ResultPanel result={result} onShare={vi.fn()} />);
    expect(screen.getByText(/基数上下限/)).toBeInTheDocument();
  });

  it('renders the zero-payout note when lifespan is before retirement', () => {
    const result = calculate({ ...base, lifeExpectancy: 55 }, REGIONS);
    render(<ResultPanel result={result} onShare={vi.fn()} />);
    expect(screen.getByText(/领取期为 0/)).toBeInTheDocument();
  });

  it('renders a copy-link action when provided', () => {
    render(
      <ResultPanel
        result={calculate(base, REGIONS)}
        onShare={vi.fn()}
        onCopyLink={vi.fn()}
        copied={false}
      />,
    );
    expect(screen.getByRole('button', { name: '复制方案链接' })).toBeInTheDocument();
  });

  it('shows the formula with the actual values', async () => {
    render(<ResultPanel result={calculate(base, REGIONS)} onShare={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: '查看计算公式' }));
    const dialog = screen.getByRole('dialog', { name: '每月养老金计算公式' });
    expect(dialog).toHaveTextContent('基础养老金');
    expect(dialog).toHaveTextContent('1,813');
    expect(dialog).toHaveTextContent('139');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '关闭计算公式' })).toHaveFocus();
    });
  });
});
