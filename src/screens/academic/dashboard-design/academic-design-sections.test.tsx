import type { ReactNode } from 'react';

import { it, vi, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { AcademicDesignSections } from './academic-design-sections';
import { academicInsightsAreas } from '../insights/academic-insights-catalog';

import type { AcademicInsightsDisplayArea } from '../insights/academic-insights-model';

const draw = vi.hoisted(() => vi.fn());

vi.mock('./academic-design-section', () => ({
  AcademicDesignSection: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('./academic-design-visualization', () => ({
  AcademicDesignVisualization: ({ entry }: { entry: AcademicInsightsDisplayArea }) => {
    draw(entry.section.summary);
    return <div>{entry.section.summary}</div>;
  },
}));

it('keeps an unchanged dashboard visualization and redraws it when its data changes', () => {
  const area = academicInsightsAreas.find((item) => item.key === 'settings')!;
  const entry: AcademicInsightsDisplayArea = {
    area,
    links: [],
    section: {
      key: 'settings',
      status: 'ready',
      summary: 'Original',
      metrics: [],
      series: [],
      items: [],
    },
  };
  const view = (item: AcademicInsightsDisplayArea) => (
    <AcademicDesignSections entries={[item]} retry={vi.fn()} refreshing={false} />
  );
  const { rerender } = render(view(entry));
  expect(screen.getByText('Original')).toBeVisible();
  draw.mockClear();
  rerender(view(entry));
  expect(draw).not.toHaveBeenCalled();
  rerender(view({ ...entry, section: { ...entry.section, summary: 'Updated' } }));
  expect(screen.getByText('Updated')).toBeVisible();
});
