import { it, vi, expect, describe } from 'vitest';
import { render, screen } from '@testing-library/react';

import Loading from './loading';

const { usePathname } = vi.hoisted(() => ({ usePathname: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname }));

describe('Student route loading', () => {
  it.each([
    '/student/profile',
    '/student/records/birthdays',
    '/student/records/houses',
    '/student/records/settings/i-card-templates',
    '/student/student-i-card',
    '/student/certificates',
    '/student/reports',
  ])('lets the page handle loading for %s', (path) => {
    usePathname.mockReturnValue(path);
    const { container } = render(<Loading />);
    expect(container).toBeEmptyDOMElement();
  });

  it('retains the route fallback outside Student Records', () => {
    usePathname.mockReturnValue('/student/attendance/take-attendance');
    render(<Loading />);
    expect(screen.getByRole('status', { name: 'Loading Student screen' })).toBeVisible();
  });
});
