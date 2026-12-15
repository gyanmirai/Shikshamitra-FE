import type { RecordsReportJob } from 'src/redux/student/records/student-record-reports-api';

import { render, screen } from '@testing-library/react';
import { vi, it, expect, describe, beforeEach } from 'vitest';

import StudentReportScopeDialog from './StudentReportScopeDialog';

const mocks = vi.hoisted(() => ({
  grants: ['Students.Records.Reports.View', 'Students.Records.Birthdays.View'],
  birthdayOptions: vi.fn(),
  directoryOptions: vi.fn(),
}));

vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: (selector: (state: object) => unknown) =>
    selector({
      auth: { permissions: mocks.grants.map((name) => ({ name, isGranted: true })) },
      confirmPopup: { isChanges: false },
    }),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/redux/student/records/student-birthdays-api', () => ({
  useGetStudentBirthdayOptionsQuery: mocks.birthdayOptions,
}));
vi.mock('src/redux/student/records/student-records-api', () => ({
  useGetStudentRecordsDirectoryOptionsQuery: mocks.directoryOptions,
}));

const job: RecordsReportJob = {
  id: 'job-1',
  reportType: 'BirthdayWishList',
  status: 'Completed',
  creationTime: '2026-10-13T06:07:00Z',
  expiresAt: '2026-10-14T06:07:00Z',
  canDownload: true,
  request: {
    reportType: 'BirthdayWishList',
    academicYearId: 'saved-year',
    divisionId: 'saved-division',
    birthdayFrom: '2026-12-31',
    birthdayTo: '2027-01-07',
  },
};

describe('Saved Birthday report scope', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.grants = ['Students.Records.Reports.View', 'Students.Records.Birthdays.View'];
    mocks.directoryOptions.mockReturnValue({});
    mocks.birthdayOptions.mockReturnValue({});
  });

  it('uses saved dates and resolves labels with Birthday access alone', () => {
    mocks.birthdayOptions.mockReturnValue({
      currentData: {
        academicYears: [{ id: 'saved-year', name: '2026–27' }],
        divisions: [{ id: 'saved-division', name: 'Division A' }],
      },
    });
    render(<StudentReportScopeDialog job={job} onClose={vi.fn()} />);

    expect(mocks.birthdayOptions).toHaveBeenCalledWith({ academicYearId: 'saved-year' }, { skip: false });
    expect(mocks.directoryOptions).toHaveBeenCalledWith({ academicYearId: 'saved-year' }, { skip: true });
    expect(screen.getByText('31/12/2026 – 07/01/2027')).toBeVisible();
    expect(screen.getByText('Division A')).toBeVisible();
  });

  it('skips both hierarchy queries when only Student List access is available', () => {
    mocks.grants = ['Students.Records.Reports.View', 'Students.Records.StudentList.View'];
    render(<StudentReportScopeDialog job={job} onClose={vi.fn()} />);

    expect(mocks.birthdayOptions).toHaveBeenCalledWith({ academicYearId: 'saved-year' }, { skip: true });
    expect(mocks.directoryOptions).toHaveBeenCalledWith({ academicYearId: 'saved-year' }, { skip: true });
    expect(screen.getByText('31/12/2026 – 07/01/2027')).toBeVisible();
    expect(screen.queryByText('Division A')).not.toBeInTheDocument();
  });
});
