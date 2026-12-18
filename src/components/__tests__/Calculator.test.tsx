// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { Calculator } from '../Calculator';

afterEach(() => {
  window.localStorage.clear();
  window.history.replaceState({}, '', '/');
});

describe('Calculator', () => {
  it('changes the headline when the tier changes', async () => {
    render(<Calculator />);
    const before = screen.getByTestId('monthly-total').textContent;
    const tierGroup = screen.getByRole('group', { name: '缴费档次' });
    await userEvent.click(within(tierGroup).getByRole('button', { name: '300%' }));
    expect(screen.getByTestId('monthly-total').textContent).not.toBe(before);
  });

  it('warns and uses defaults for an invalid share link', async () => {
    window.history.replaceState({}, '', '/?r=xx');
    render(<Calculator />);
    expect(await screen.findByText(/链接参数无法识别/)).toBeInTheDocument();
  });

  it('ignores corrupt localStorage', () => {
    window.localStorage.setItem('pension-ledger:input', '{"regionId":"gd"}');
    render(<Calculator />);
    expect(screen.getByTestId('monthly-total')).toBeInTheDocument();
  });

  it('opens the share card dialog and focuses the close action', async () => {
    render(<Calculator />);
    await userEvent.click(screen.getByRole('button', { name: /生成.*卡片/ }));
    const dialog = screen.getByRole('dialog', { name: '测算卡片' });
    expect(dialog).toBeInTheDocument();
    await waitFor(() => {
      expect(within(dialog).getByRole('button', { name: '关闭' })).toHaveFocus();
    });
  });

  it('recomputes the monthly payment when identity changes', async () => {
    render(<Calculator />);
    const input = screen.getByLabelText(/当前月缴/) as HTMLInputElement;
    const before = input.value;
    await userEvent.click(screen.getByRole('button', { name: '企业职工' }));
    expect((screen.getByLabelText(/当前月缴/) as HTMLInputElement).value).not.toBe(before);
  });

  it('saves a scenario in the library', async () => {
    render(<Calculator />);
    await userEvent.click(screen.getByText(/方案库/));
    await userEvent.click(screen.getByRole('button', { name: '保存当前方案' }));
    expect(await screen.findByDisplayValue('方案 1')).toBeInTheDocument();
  });

  it('shows the delta strip after setting a baseline', async () => {
    render(<Calculator />);
    await userEvent.click(screen.getByRole('button', { name: '设为对比基准' }));
    expect(screen.getByText('对比基准')).toBeInTheDocument();
    const tierGroup = screen.getByRole('group', { name: '缴费档次' });
    await userEvent.click(within(tierGroup).getByRole('button', { name: '100%' }));
    expect(screen.getByText('未来多缴')).toBeInTheDocument();
  });
});
