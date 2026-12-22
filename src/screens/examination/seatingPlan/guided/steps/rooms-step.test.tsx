import { it, expect, describe } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { RoomsStep } from './rooms-step';

import type { GuidedStepProps } from '../types';

describe('RoomsStep', () => {
  it('displays division names in ascending order without changing the plan or room assignments', () => {
    const divisions = [
      { id: 'division-b', name: '8-B' },
      { id: 'division-a', name: '8-A' },
    ];
    const props = {
      workspace: { standardName: 'Std 8' },
      workflow: {
        selectedPlan: {
          name: 'Weekly Exam Main plan',
          totalStudents: 11,
          divisions,
          availableRooms: [
            {
              roomId: 'room-a',
              roomName: 'G-03',
              divisionIds: ['division-a'],
              capacity: 54,
              usableCapacity: 54,
            },
            {
              roomId: 'room-b',
              roomName: 'G-04',
              divisionIds: ['division-b'],
              capacity: 60,
              usableCapacity: 60,
            },
          ],
        },
        formik: { values: { selectedRoomIds: ['room-a', 'room-b'] } },
      },
    } as GuidedStepProps;

    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <RoomsStep {...props} />
      </ThemeProvider>
    );

    expect(screen.getByText('Std 8 · Weekly Exam Main plan · 8-A, 8-B')).toBeVisible();
    expect(screen.getByRole('checkbox', { name: /G-03 Assigned to 8-A/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /G-04 Assigned to 8-B/ })).toBeChecked();
    expect(screen.getByText('11 students · 114 usable seats selected')).toBeVisible();
    expect(divisions.map((division) => division.name)).toEqual(['8-B', '8-A']);
  });
});
