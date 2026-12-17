import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { AnnouncementStatus } from 'src/enums/communication_announcement_status_type';

import SchoolManagementViewDetails from './SchoolManagementViewDetails';
import { getSchoolWiseAnnouncementInitialValues } from '../getSchoolInitialValues';

it('renders formatted content and offers read-only access to all saved attachments', () => {
  const announcement = {
    ...getSchoolWiseAnnouncementInitialValues(null),
    title: 'School assembly',
    description: '<p>Meet in the <strong>hall</strong>.</p><script>alert(1)</script>',
    createdBy: 'School Admin',
    status: AnnouncementStatus.Delivered,
    attachments: [
      { name: 'Instructions.pdf', url: '/api/files/instructions.pdf', sizeInBytes: 1024 },
      { name: 'Hall.png', url: '/api/files/hall.png', sizeInBytes: 512 },
    ],
  };

  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <SchoolManagementViewDetails
        open
        announcement={announcement}
        academicYearName="2026–2027"
        onClose={() => undefined}
      />
    </ThemeProvider>
  );

  expect(screen.getByRole('dialog', { name: 'School assembly' })).toBeVisible();
  expect(screen.getByText('hall').tagName).toBe('STRONG');
  expect(screen.queryByText(/alert\(1\)/)).not.toBeInTheDocument();
  expect(screen.getByText('School Admin')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Download Instructions.pdf' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Download Hall.png' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: /remove/i })).not.toBeInTheDocument();
});
