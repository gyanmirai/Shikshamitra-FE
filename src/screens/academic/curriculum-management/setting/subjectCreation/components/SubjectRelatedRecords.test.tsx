import { it, vi, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { academicPaths } from 'src/constants/academic-menu';
import { render, screen, within } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { SubjectRelatedRecords } from './SubjectRelatedRecords';

const theme = createTheme(defaultSettings);
const emptyCounts = {
  allocations: 0,
  chapters: 0,
  timetablePeriods: 0,
  examinations: 0,
  lessonPlans: 0,
};

function renderRelatedRecords(props: Partial<React.ComponentProps<typeof SubjectRelatedRecords>>) {
  const onNavigate = vi.fn();
  render(
    <ThemeProvider theme={theme}>
      <SubjectRelatedRecords
        allocationLabels={[]}
        electiveGroupLabels={[]}
        counts={emptyCounts}
        isInUse={false}
        onNavigate={onNavigate}
        {...props}
      />
    </ThemeProvider>
  );
  return onNavigate;
}

it('previews linked records, expands each row independently, and keeps shortcuts visible', async () => {
  const user = userEvent.setup();
  const onNavigate = renderRelatedRecords({
    allocationLabels: ['Class 3 (COM-307)', 'Class 9', 'Class 10'],
    electiveGroupLabels: ['Computing Group'],
    counts: { ...emptyCounts, allocations: 3, chapters: 2 },
    isInUse: true,
  });
  const classes = screen.getByRole('button', { name: 'Allocated Classes (3)' });
  const groups = screen.getByRole('button', { name: 'Elective Groups (1)' });
  const syllabus = screen.getByRole('button', { name: 'Syllabus' });

  expect(classes).toHaveTextContent('Class 3 (COM-307) · Class 9 · +1 more');
  expect(groups).toHaveTextContent('Computing Group');
  expect(classes).toHaveAttribute('aria-expanded', 'false');
  expect(groups).toHaveAttribute('aria-expanded', 'false');
  expect(syllabus).toBeVisible();

  classes.focus();
  await user.keyboard('{Enter}');
  const classRegion = screen.getByRole('region', { name: 'Allocated Classes (3)' });
  expect(classRegion.id).toBe(classes.getAttribute('aria-controls'));
  expect(within(classRegion).getAllByRole('listitem')).toHaveLength(3);
  expect(groups).toHaveAttribute('aria-expanded', 'false');

  await user.click(groups);
  expect(classes).toHaveAttribute('aria-expanded', 'true');
  expect(groups).toHaveAttribute('aria-expanded', 'true');
  await user.click(syllabus);
  expect(onNavigate).toHaveBeenCalledWith(academicPaths.curriculum.chaptersManagement);
});

it('keeps shortcuts for subjects that only have module records', () => {
  renderRelatedRecords({ counts: { ...emptyCounts, examinations: 1 }, isInUse: true });

  expect(screen.getByRole('heading', { name: 'Related Records' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Examinations' })).toBeVisible();
  expect(screen.queryByRole('button', { name: /Allocated Classes|Elective Groups/ })).toBeNull();
});

it('omits the card when it has no linked records or available shortcuts', () => {
  renderRelatedRecords({ counts: { ...emptyCounts, chapters: 1 } });

  expect(screen.queryByRole('heading', { name: 'Related Records' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Syllabus' })).toBeNull();
});
