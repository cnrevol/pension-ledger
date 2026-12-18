// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ScenarioLibrary } from '../ScenarioLibrary';
import { DEFAULT_INPUT } from '../../lib/defaults';
import { toSavedScenario } from '../../lib/scenarios';

const scenarios = [
  toSavedScenario({ ...DEFAULT_INPUT, ratio: 0.6, futureRatio: 0.6 }, '方案 A', 'a'),
  toSavedScenario({ ...DEFAULT_INPUT, ratio: 1, futureRatio: 1 }, '方案 B', 'b'),
];

const baseProps = {
  onSave: vi.fn(),
  onLoad: vi.fn(),
  onDelete: vi.fn(),
  onRename: vi.fn(),
  storageError: null,
  max: 3,
};

describe('ScenarioLibrary', () => {
  it('shows the empty state and save action', async () => {
    render(<ScenarioLibrary scenarios={[]} {...baseProps} />);
    await userEvent.click(screen.getByText(/方案库/));
    expect(screen.getByText(/还没有保存方案/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '保存当前方案' })).toBeEnabled();
  });

  it('lists saved scenarios and compares two', async () => {
    render(<ScenarioLibrary scenarios={scenarios} {...baseProps} />);
    await userEvent.click(screen.getByText(/方案库/));
    expect(screen.getByDisplayValue('方案 A')).toBeInTheDocument();
    expect(screen.getByDisplayValue('方案 B')).toBeInTheDocument();
    expect(screen.getByText('领取 / 缴费')).toBeInTheDocument();
  });

  it('disables saving at the limit', async () => {
    render(
      <ScenarioLibrary
        scenarios={[...scenarios, toSavedScenario(DEFAULT_INPUT, '方案 C', 'c')]}
        {...baseProps}
      />,
    );
    await userEvent.click(screen.getByText(/方案库/));
    expect(screen.getByRole('button', { name: '保存当前方案' })).toBeDisabled();
  });
});
