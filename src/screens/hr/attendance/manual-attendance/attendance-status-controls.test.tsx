import { it, vi, expect, describe } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { AttendanceTimeCell } from './attendance-time-cell';
import { AttendanceStatusHeader, AttendanceStatusButtons } from './attendance-status-controls';
import {
  MANUAL_CORRECTION_BLOCKED_REASON,
  MANUAL_ATTENDANCE_UI_STATUS as status,
} from './status-mapper';

const theme = createTheme(defaultSettings);
const row = { id: 'e1', employeeCode: 'EMP1', status: status.Present, savedStatus: status.Present };
describe('Manual attendance status controls', () => {
  it('offers three bulk actions, refuses disabled actions and keeps Pending display only', () => {
    const onMark = vi.fn();
    const view = render(
      <ThemeProvider theme={theme}>
        <AttendanceStatusHeader
          rows={[row, { ...row, id: 'e2', status: status.Pending }]}
          onMark={onMark}
          isDisabled={(value) => value === status.Present}
        />
      </ThemeProvider>
    );
    expect(view.getAllByRole('button')).toHaveLength(3);
    expect(view.getAllByText('1')).toHaveLength(2);
    fireEvent.click(view.getByRole('button', { name: 'Mark this page as Present' }));
    fireEvent.click(view.getByRole('button', { name: 'Mark this page as Half Day' }));
    expect(onMark.mock.calls).toEqual([[status.HalfDay]]);
    view.unmount();
  });
  it('keeps saved attendance out of Pending and approved leave out of the action list', () => {
    const onMark = vi.fn();
    const view = render(
      <ThemeProvider theme={theme}>
        <AttendanceStatusButtons row={row} value={row.status} onMark={onMark} />
        <AttendanceStatusButtons
          row={{ ...row, id: 'e2', employeeCode: 'EMP2', isApprovedLeave: true }}
          value={status.OnLeave}
          onMark={onMark}
        />
      </ThemeProvider>
    );
    expect(view.getAllByRole('button')).toHaveLength(4);
    expect(view.getByText('Approved leave')).toBeTruthy();
    fireEvent.click(view.getByRole('button', { name: 'Mark EMP1 Pending' }));
    fireEvent.click(view.getByRole('button', { name: 'Mark EMP1 Absent' }));
    expect(onMark.mock.calls).toEqual([[row.id, status.Absent]]);
    view.unmount();
  });
  it('explains why a protected mark and its times cannot be changed', async () => {
    const onMark = vi.fn();
    const blocked = { ...row, manualCorrectionBlocked: true, captureMode: 'integrated' as const };
    const view = render(
      <ThemeProvider theme={theme}>
        <AttendanceStatusButtons row={blocked} value={row.status} onMark={onMark} />
        <AttendanceTimeCell
          value="09:00"
          row={blocked}
          field="timeIn"
          editingCell={null}
          setEditingCell={vi.fn()}
          canMutateCurrentDay
          statusReadOnly={false}
          updateRow={vi.fn()}
        />
      </ThemeProvider>
    );
    const absent = view.getByRole('button', { name: 'Mark EMP1 Absent' });
    fireEvent.click(absent);
    expect(onMark).not.toHaveBeenCalled();
    fireEvent.mouseOver(absent);
    expect(await view.findByRole('tooltip')).toHaveTextContent(MANUAL_CORRECTION_BLOCKED_REASON);
    expect(view.queryByRole('button', { name: 'Edit In-Time for EMP1' })).toBeNull();
    view.unmount();
  });
});
