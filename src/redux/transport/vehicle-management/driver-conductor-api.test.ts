import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { transportType } from 'src/redux/tagTypes';
import { clearCachedAuthSession } from 'src/redux/session-cache';

import { driverConductorApi as api } from './driver-conductor-api';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

it('refreshes the staff list after creation without rechecking the applicant as a new staff member', async () => {
  clearCachedAuthSession();
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  const academicMediumId = 'medium-1';
  const employeeId = 'employee-1';
  const staffId = 'staff-1';
  const draft = { academicMediumId, employeeId, role: 0 };
  let saved = false;
  let listReads = 0;
  const documentReads: Array<string | null> = [];
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(null)),
    http.get('*/api/transport/staff', () => {
      listReads += 1;
      return HttpResponse.json({ items: [], totalCount: 0 });
    }),
    http.get('*/api/transport/staff/employee-documents', ({ request }) => {
      const id = new URL(request.url).searchParams.get('staffId');
      documentReads.push(id);
      return saved && !id
        ? HttpResponse.json({ errorCode: 'TR:Staff:050001' }, { status: 400 })
        : HttpResponse.json({ documents: [], canUpload: true, canPreview: true });
    }),
    http.post('*/api/transport/staff', () => {
      saved = true;
      return HttpResponse.json({ id: staffId });
    })
  );

  const list = store.dispatch(api.endpoints.getDriverConductorData.initiate({ academicMediumId }));
  const draftChecklist = store.dispatch(
    api.endpoints.getTransportStaffEmployeeDocuments.initiate(draft)
  );

  try {
    await Promise.all([list.unwrap(), draftChecklist.unwrap()]);
    await store
      .dispatch(
        api.endpoints.addDriverConductor.initiate({
          academicMediumId,
          body: { employeeId, role: 0 },
        })
      )
      .unwrap();
    await waitFor(() => expect(listReads).toBe(2));
    await store
      .dispatch(
        api.endpoints.getTransportStaffEmployeeDocuments.initiate({ academicMediumId, staffId })
      )
      .unwrap();

    expect(documentReads).toEqual([null, staffId]);
    expect(
      api.util.selectInvalidatedBy(store.getState(), [transportType.driverConductorData])
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ originalArgs: { academicMediumId, staffId } }),
      ])
    );
  } finally {
    store.dispatch(api.util.resetApiState());
    clearCachedAuthSession();
  }
});
