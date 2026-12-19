import type { GroupPreviewLayout } from './GroupPreview';

import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within } from '@testing-library/react';

import { GroupPreview } from './GroupPreview';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const layouts: GroupPreviewLayout[] = ['compact', 'overview', 'linear', 'split', 'byAudience'];
const theme = createTheme(defaultSettings);
const rules = {
  selection: {
    divisionIds: [],
    roleIds: ['teacher'],
    studentFilters: [],
    employeeFilters: [],
  },
  academicTree: [],
  roleNames: new Map([['teacher', 'Teacher']]),
  ruleFields: { student: { fields: [] }, employee: { fields: [] } },
  excludedStudentCount: 1,
  excludedEmployeeCount: 0,
};

it.each(layouts)('keeps the full review data available in the %s layout', (layout) => {
  render(
    <ThemeProvider theme={theme}>
      <GroupPreview
        {...rules}
        name="Review group"
        description="<p>Group description</p>"
        audience={{ memberCount: 8, studentCount: 2, employeeCount: 6, directMemberCount: 1 }}
        layout={layout}
      />
    </ThemeProvider>
  );

  const information = within(screen.getByRole('region', { name: 'General Information' }));
  expect(information.getByText('Review group')).toBeVisible();
  expect(information.getByText('Group description')).toBeVisible();
  expect(within(screen.getByRole('group', { name: 'Total members' })).getByText('8')).toBeVisible();
  expect(
    within(screen.getByRole('group', { name: 'Direct members' })).getByText('1')
  ).toBeVisible();
  expect(
    screen.getByText('Direct members are included in the student and employee totals.')
  ).toBeVisible();
  expect(screen.getByRole('region', { name: 'Academic Filters' })).toBeVisible();
  expect(
    within(screen.getByRole('region', { name: 'Student Rules' })).getByText('1 student excluded')
  ).toBeVisible();
  expect(within(screen.getByRole('region', { name: 'Roles' })).getByText('Teacher')).toBeVisible();
  expect(screen.getByRole('region', { name: 'Employee Rules' })).toHaveTextContent(
    'No employee rules applied.'
  );
});

it('keeps zero counts and the empty audience message visible', () => {
  render(
    <ThemeProvider theme={theme}>
      <GroupPreview
        {...rules}
        name="Empty group"
        audience={{ memberCount: 0, studentCount: 0, employeeCount: 0, directMemberCount: 0 }}
      />
    </ThemeProvider>
  );

  expect(within(screen.getByRole('group', { name: 'Total members' })).getByText('0')).toBeVisible();
  expect(screen.getByRole('alert')).toHaveTextContent('No one matches the current rules.');
});

it('pairs compact review cards in order and gives each a keyboard-accessible scroll region', () => {
  render(
    <ThemeProvider theme={theme}>
      <GroupPreview {...rules} name="Compact group" layout="compact" />
    </ThemeProvider>
  );

  const titles = ['Academic Filters', 'Roles', 'Student Rules', 'Employee Rules'];
  const sections = screen
    .getAllByRole('region')
    .filter((region) => titles.includes(region.getAttribute('aria-label') ?? ''));

  expect(sections.map((section) => section.getAttribute('aria-label'))).toEqual(titles);
  for (const title of titles) {
    expect(
      within(screen.getByRole('region', { name: title })).getByRole('region', {
        name: `${title} content`,
      })
    ).toHaveAttribute('tabindex', '0');
  }
});
