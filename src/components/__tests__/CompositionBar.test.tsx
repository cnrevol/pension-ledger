// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CompositionBar } from '../CompositionBar';

describe('CompositionBar', () => {
  it('shows the two shares of the monthly pension', () => {
    render(<CompositionBar basic={750} account={250} />);
    expect(screen.getByText(/基础 75%/)).toBeInTheDocument();
    expect(screen.getByText(/个人账户 25%/)).toBeInTheDocument();
  });

  it('handles a zero total without NaN', () => {
    render(<CompositionBar basic={0} account={0} />);
    expect(screen.getByText(/基础 0%/)).toBeInTheDocument();
  });
});
