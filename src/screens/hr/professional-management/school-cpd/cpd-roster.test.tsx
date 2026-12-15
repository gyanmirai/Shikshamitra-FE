import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, afterEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import { CpdRoster } from './cpd-roster';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
vi.mock('next-auth/react', () => ({
  getSession: async () => ({ accessToken: 'fixture-token', profile: { tenantid: 'school', sub: 'staff' } }),
}));

const period = {
  id: 'period', boardId: 'board', boardName: 'CBSE', startsOn: '2026-04-01', endsOn: '2027-03-31',
  policyReference: 'CPD policy', isCbse: true, acceptSignedRoster: true, allowOwnClaims: true,
};

afterEach(() => {
  clearCachedAuthSession();
  vi.unstubAllGlobals();
});

it('previews a workshop after the coordinator removes an optional duty nomination', async () => {
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  const preview = vi.fn();
  vi.stubGlobal('fetch', async (request: Request) => {
    if (request.url.endsWith('/participants')) {
      return Response.json([{ id: 'enrolment', employeeId: 'teacher', code: 'ST-01', name: 'Teacher',
        startsOn: period.startsOn, endsOn: period.endsOn }]);
    }
    const body = await request.json();
    preview(body);
    if (body.dutyStartsAt || body.dutyEndsAt || body.attendees.some((row: { dutyNominee: boolean }) => row.dutyNominee)) {
      return Response.json({ error: { message: 'Duty nomination is missing' } }, { status: 400 });
    }
    return Response.json({ rows: [{ employeeId: 'teacher', periodId: 'period', status: 'ReadyToAttest' }] });
  });
  render(<Provider store={store}><CpdRoster owner="school:staff" periods={[period]} /></Provider>);
  const enter = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label, { exact: false }), { target: { value } });
  enter('Activity', 'School workshop');
  enter('Provider', 'Fixture school');
  enter('Completed on', '2026-11-10');
  enter('Actual minutes', '120');
  enter('School-held evidence reference', 'Signed sheet');
  enter('Staff codes from the signed roster', 'ST-01');
  const add = screen.getByRole('button', { name: 'Add matched attendees' });
  await waitFor(() => expect(add).toBeEnabled());
  fireEvent.click(add);

  const reference = 'Official-duty nomination reference';
  enter(reference, 'Duty order');
  enter('Duty starts (India time)', '2026-11-10T09:00');
  enter('Duty ends (India time)', '2026-11-10T10:00');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Nominated for duty' }));
  enter(reference, '');
  fireEvent.click(screen.getByRole('button', { name: 'Preview roster' }));

  await waitFor(() => expect(preview).toHaveBeenCalledOnce());
  expect(preview).toHaveBeenCalledWith(expect.objectContaining({
    nominationReference: null, dutyStartsAt: null, dutyEndsAt: null,
    attendees: [expect.objectContaining({ employeeId: 'teacher', dutyNominee: false })],
  }));
  expect(await screen.findByText(/ready to credit from signed roster/i)).toBeVisible();
  enter(reference, 'New duty order');
  expect(screen.getByLabelText('Duty starts (India time)', { exact: false })).toHaveValue('');
  expect(screen.getByLabelText('Duty ends (India time)', { exact: false })).toHaveValue('');
  expect(screen.getByRole('checkbox', { name: 'Nominated for duty' })).not.toBeChecked();
});
