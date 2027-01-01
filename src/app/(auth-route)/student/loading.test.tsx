import { it, vi, expect, describe } from 'vitest';
import { render, screen } from '@testing-library/react';

import Loading from './loading';

const { usePathname } = vi.hoisted(() => ({ usePathname: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname }));

describe('Student route loading', () => {
  it.each(['/student/dashboard', '/student/dashboard/', '/student/overview'])(
    'uses the dashboard loading screen for %s',
    (path) => {
      usePathname.mockReturnValue(path);
      render(<Loading />);
      expect(screen.getByRole('status', { name: 'Loading student dashboard' })).toBeVisible();
      expect(
        screen.queryByRole('status', { name: 'Loading Student screen' })
      ).not.toBeInTheDocument();
    }
  );

  it.each([
    '/student',
    '/student/setup',
    '/student/admissions',
    '/student/admissions/inquiries',
    '/student/admissions/inquiries/',
    '/student/admissions/pipeline',
    '/student/admissions/applications',
    '/student/admissions/assessments',
    '/student/admissions/reports',
    '/student/admissions/settings/cycles',
    '/student/admissions/settings/forms',
    '/student/admissions/settings/forms/form-id/preview',
    '/student/admissions/settings/workflows',
    '/student/admissions/settings/workflows/workflow-id',
    '/student/admissions/settings/offerings',
    '/student/admissions/settings/public-inquiry-links',
    '/student/admissions/settings/intake-assignment',
    '/student/admissions/settings/assessment-slots',
    '/student/admissions/applicants/applicant-id',
    '/student/profile',
    '/student/records/directory',
    '/student/records/birthdays',
    '/student/records/houses',
    '/student/records/reports',
    '/student/records/settings',
    '/student/records/settings/i-card-templates',
    '/student/records/settings/create-house',
    '/student/records/settings/certificate-settings',
    '/student/student-i-card',
    '/student/certificates',
    '/student/reports',
    '/student/studentRecords/setting',
    '/student/student-sibling',
    '/student/attendance/dashboard',
    '/student/attendance/take-attendance',
    '/student/attendance/leave-absent',
    '/student/attendance/reports',
    '/student/attendance/setting',
    '/student/attendance/notification',
    '/student/upload-student-photo',
    '/student/upload-student-documents',
  ])('lets the page handle loading for %s', (path) => {
    usePathname.mockReturnValue(path);
    const { container } = render(<Loading />);
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    '/student/admissions/inquiries/new',
    '/student/admissions/inquiries/inquiry-id/edit',
  ])('uses the existing Inquiry form skeleton for %s', (path) => {
    usePathname.mockReturnValue(path);
    render(<Loading />);
    expect(screen.getByRole('status', { name: 'Loading Inquiry Form' })).toBeVisible();
    expect(screen.getByText('Admission Interest')).toBeVisible();
  });

  it.each([
    '/student/onboarding',
    '/student/onboarding/setup',
    '/student/onboarding/settings',
    '/student/onboarding/settings/gr-number',
    '/student/onboarding/settings/roll-number',
    '/student/onboarding/settings/readiness-access',
    '/student/onboarding/settings/numbering-placement',
    '/student/onboarding/settings/operational-policies',
    '/student/onboarding/settings/accounts-access',
    '/student/onboarding/settings/rules',
  ])('retains the existing onboarding skeleton for %s', (path) => {
    usePathname.mockReturnValue(path);
    render(<Loading />);
    expect(screen.getByRole('status', { name: 'Loading onboarding configuration' })).toBeVisible();
  });

  it.each([
    '/student/admissions/applications/application-id',
    '/student/admissions/pipeline/applications/application-id',
  ])('retains the existing application workspace skeleton for %s', (path) => {
    usePathname.mockReturnValue(path);
    render(<Loading />);
    expect(screen.getByRole('status', { name: 'Loading Admission Workspace' })).toBeVisible();
  });

  it('removes the form skeleton when navigating back to the inquiry list', () => {
    usePathname.mockReturnValue('/student/admissions/inquiries/new');
    const { container, rerender } = render(<Loading />);
    expect(screen.getByRole('status', { name: 'Loading Inquiry Form' })).toBeVisible();

    usePathname.mockReturnValue('/student/admissions/inquiries');
    rerender(<Loading />);
    expect(container).toBeEmptyDOMElement();
  });
});
