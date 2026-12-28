import { it, vi, expect } from 'vitest';

import RetiredCommunicationEventsAndHolidaysPage from './page';
import RetiredCommunicationEventsAndHolidaysRequestPage from './request/page';

const { redirect } = vi.hoisted(() => ({
  redirect: vi.fn(),
}));

vi.mock('next/navigation', () => ({ redirect }));

it.each([
  ['events-holidays', RetiredCommunicationEventsAndHolidaysPage],
  ['events-holidays/request', RetiredCommunicationEventsAndHolidaysRequestPage],
] as const)('redirects retired communication %s route to Calendar View', (_label, page) => {
  redirect.mockClear();
  page();
  expect(redirect).toHaveBeenCalledWith('/calendar/view');
});
