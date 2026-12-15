import dayjs from 'dayjs';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { shiftManagementType } from 'src/redux/tagTypes';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { act, screen, waitFor, fireEvent } from '@testing-library/react';

import { StandardManagementForm } from './standard-management-form';
import { renderAcademicOrder, createAcademicOrderStore } from './academic-order-test-utils';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

dayjs.extend(customParseFormat);

const assigned = {
  id: 'assigned-shift',
  shiftName: 'Saved morning shift',
  startTime: '08:00:00',
  endTime: '12:00:00',
};
const available = { ...assigned, id: 'available-shift', shiftName: 'Available shift' };
const record = { id: 'standard-1', name: 'Class 1', ageLowerLimit: 6, shiftId: assigned.id };
const shiftsUrl = '*/api/app/shift-management';
let store: ReturnType<typeof createAcademicOrderStore>;

beforeEach(() => {
  store = createAcademicOrderStore();
  clearCachedAuthSession();
  mswServer.use(http.get('*/api/auth/session', () => HttpResponse.json(null)));
});

afterEach(() => {
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
});

it('shows the existing assigned shift outside the page and preserves it on save', async () => {
  const close = vi.fn();
  let detailReads = 0;
  let listReads = 0;
  let payload: unknown;
  mswServer.use(
    http.get(shiftsUrl, () => {
      listReads += 1;
      return HttpResponse.json({ items: [available], totalCount: 12 });
    }),
    http.get(`${shiftsUrl}/:id`, () => {
      detailReads += 1;
      return HttpResponse.json(assigned);
    }),
    http.put('*/api/app/standard/standard-1', async ({ request }) => {
      payload = await request.json();
      return HttpResponse.json({});
    })
  );
  renderAcademicOrder(
    <StandardManagementForm
      handleClose={close}
      editData={{ ...record, shift: assigned }}
      organizationId="stage-1"
    />,
    store
  );
  const shift = screen.getByRole('combobox', { name: 'Shift' });
  expect(shift).toHaveValue('Saved morning shift (08:00 AM-12:00 PM)');
  await waitFor(() => expect(shift).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  expect(screen.getByRole('option', { name: /Saved morning shift/ })).toBeVisible();
  expect(screen.getByRole('option', { name: /Available shift/ })).toBeVisible();
  expect(screen.getAllByRole('option')).toHaveLength(2);
  fireEvent.keyDown(shift, { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(payload).toMatchObject({ shiftId: assigned.id });
  expect(listReads).toBe(1);
  expect(detailReads).toBe(0);
});

it('replaces the stored option with the current catalogue entry without a duplicate', async () => {
  let items = [available];
  mswServer.use(http.get(shiftsUrl, () => HttpResponse.json({ items, totalCount: 12 })));
  renderAcademicOrder(
    <StandardManagementForm
      handleClose={vi.fn()}
      editData={{ ...record, shift: assigned }}
      organizationId="stage-1"
    />,
    store
  );
  const shift = screen.getByRole('combobox', { name: 'Shift' });
  await waitFor(() => expect(shift).toBeEnabled());
  expect(shift).toHaveValue('Saved morning shift (08:00 AM-12:00 PM)');
  items = [available, { ...assigned, shiftName: 'Current morning shift' }];
  act(() => {
    store.dispatch(api.util.invalidateTags([shiftManagementType.shift]));
  });
  await waitFor(() => expect(shift).toHaveValue('Current morning shift (08:00 AM-12:00 PM)'));
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  expect(screen.getByRole('option', { name: /Current morning shift/ })).toBeVisible();
  expect(screen.queryByRole('option', { name: /Saved morning shift/ })).not.toBeInTheDocument();
  expect(screen.getAllByRole('option')).toHaveLength(2);
});

it('does not offer unavailable metadata for another shift ID', async () => {
  mswServer.use(http.get(shiftsUrl, () => HttpResponse.json({ items: [available], totalCount: 12 })));
  renderAcademicOrder(
    <StandardManagementForm
      handleClose={vi.fn()}
      editData={{ ...record, shift: { ...assigned, id: 'unrelated-shift' } }}
      organizationId="stage-1"
    />,
    store
  );
  const shift = screen.getByRole('combobox', { name: 'Shift' });
  await waitFor(() => expect(shift).toBeEnabled());
  expect(shift).toHaveValue('');
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  expect(screen.getByRole('option', { name: /Available shift/ })).toBeVisible();
  expect(screen.getAllByRole('option')).toHaveLength(1);
});
