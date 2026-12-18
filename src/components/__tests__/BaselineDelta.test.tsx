// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BaselineDelta } from '../BaselineDelta';
import { calculate } from '../../core/calc';
import { REGIONS } from '../../data/regions';
import { DEFAULT_INPUT } from '../../lib/defaults';

const baselineInput = { ...DEFAULT_INPUT, ratio: 0.6, futureRatio: 0.6 };
const baselineResult = calculate(baselineInput, REGIONS);
const currentInput = { ...DEFAULT_INPUT, ratio: 1, futureRatio: 1, monthlyPayment: undefined };
const currentResult = calculate(currentInput, REGIONS);

describe('BaselineDelta', () => {
  it('offers to set a baseline', () => {
    render(
      <BaselineDelta
        current={currentResult}
        baselineInput={null}
        baselineResult={null}
        onSet={vi.fn()}
        onClear={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: '设为对比基准' })).toBeInTheDocument();
  });

  it('shows the four deltas against the baseline', () => {
    render(
      <BaselineDelta
        current={currentResult}
        baselineInput={baselineInput}
        baselineResult={baselineResult}
        onSet={vi.fn()}
        onClear={vi.fn()}
      />,
    );
    expect(screen.getByText('对比基准')).toBeInTheDocument();
    expect(screen.getByText('未来多缴')).toBeInTheDocument();
    expect(screen.getByText('每月养老金')).toBeInTheDocument();
    expect(screen.getByText('累计领取')).toBeInTheDocument();
    expect(screen.getByText('全部缴费回收')).toBeInTheDocument();
  });
});
