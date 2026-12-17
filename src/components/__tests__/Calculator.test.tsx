// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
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
    await userEvent.click(screen.getByRole('button', { name: '300%' }));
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
});
