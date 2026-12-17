// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TierCompare } from '../TierCompare';
import { REGIONS } from '../../data/regions';
import { DEFAULT_INPUT } from '../../lib/defaults';

describe('TierCompare', () => {
  it('renders the selected tiers, chart and comparison table', () => {
    render(<TierCompare input={DEFAULT_INPUT} region={REGIONS.ln} regionMap={REGIONS} />);
    expect(screen.getByText('缴费档次对照')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: '选择对比档次' })).toBeInTheDocument();
    expect(screen.getAllByRole('row').length).toBeGreaterThan(2);
    expect(screen.getByText(/累计缴费与累计领取/)).toBeInTheDocument();
  });
});
