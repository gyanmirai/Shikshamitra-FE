import { api } from 'src/redux/service';
import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { waitFor } from '@testing-library/react';

import { createDocumentTestStore } from './document-test-fixture';
import { admissionApplicationsApi } from './admission-applications-api';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
vi.mock('next-auth/react', () => ({ getSession: vi.fn().mockResolvedValue(null) }));

it.each([{ hints: undefined }, { hints: [] }, { hints: ['GENERIC'] }])(
  'preserves the changed-only PATCH transport and optional projection hints $hints',
  async ({ hints }) => {
    const store = createDocumentTestStore();
    let submitted: unknown;
    mswServer.use(
      http.patch(
        '*/api/student/enrollment/admissions/applications/application/form-values',
        async ({ request }) => {
          submitted = await request.json();
          return HttpResponse.json({ data: { values: [] } });
        }
      )
    );
    const values = [
      { fieldCode: 'CANONICAL', valueJson: '""' },
      { fieldCode: 'GENERIC', valueJson: '"Teacher"' },
    ];
    try {
      await store
        .dispatch(
          admissionApplicationsApi.endpoints.updateAdmissionApplicationFormValues.initiate({
            id: 'application',
            concurrencyStamp: 'current',
            values,
            autoFilledFieldCodes: hints,
          })
        )
        .unwrap();
      expect(submitted).toEqual(
        hints?.length
          ? { concurrencyStamp: 'current', values, autoFilledFieldCodes: ['GENERIC'] }
          : { concurrencyStamp: 'current', values }
      );
    } finally {
      store.dispatch(api.util.resetApiState());
    }
  }
);

it('updates the saved form from the PATCH while refreshing the affected application detail and workflow', async () => {
  const store = createDocumentTestStore();
  const { endpoints } = admissionApplicationsApi;
  const path = '*/api/student/enrollment/admissions/applications';
  const readForm = vi.fn(() => ({ concurrencyStamp: 'previous', values: [] }));
  const readWorkflow = vi.fn(() => ({ stages: [] }));
  const readOtherApplication = vi.fn(() => ({ id: 'other' }));
  const readApplication = vi
    .fn()
    .mockReturnValueOnce({ id: 'application', concurrencyStamp: 'previous' })
    .mockReturnValue({ id: 'application', concurrencyStamp: 'saved' });
  const values = [{ fieldCode: 'NOTE', valueJson: '"Saved answer"' }];
  mswServer.use(
    http.get(`${path}/application/form`, () => HttpResponse.json(readForm())),
    http.get(`${path}/application/workflow`, () => HttpResponse.json(readWorkflow())),
    http.get(`${path}/other`, () => HttpResponse.json(readOtherApplication())),
    http.get(`${path}/sibling/form`, () => HttpResponse.json({ status: 0, values: [] })),
    http.get(`${path}/application`, () => HttpResponse.json(readApplication())),
    http.patch(`${path}/application/form-values`, () =>
      HttpResponse.json({ data: { concurrencyStamp: 'saved', values } })
    )
  );

  try {
    await Promise.all([
      store.dispatch(endpoints.getAdmissionApplicationForm.initiate('application')).unwrap(),
      store.dispatch(endpoints.getAdmissionApplicationWorkflow.initiate('application')).unwrap(),
      store.dispatch(endpoints.getAdmissionApplication.initiate('application')).unwrap(),
      store.dispatch(endpoints.getAdmissionApplication.initiate('other')).unwrap(),
      store
        .dispatch(endpoints.getAdmissionApplicationForm.initiate('sibling', { subscribe: false }))
        .unwrap(),
    ]);
    await store
      .dispatch(
        endpoints.updateAdmissionApplicationFormValues.initiate({
          id: 'application',
          concurrencyStamp: 'previous',
          values,
        })
      )
      .unwrap();

    await waitFor(() => expect(readApplication).toHaveBeenCalledTimes(2));
    expect(readForm).toHaveBeenCalledOnce();
    await waitFor(() => expect(readWorkflow).toHaveBeenCalledTimes(2));
    expect(readOtherApplication).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(
        endpoints.getAdmissionApplicationForm.select('sibling')(store.getState()).isUninitialized
      ).toBe(true)
    );
    expect(
      endpoints.getAdmissionApplicationForm.select('application')(store.getState()).data
    ).toMatchObject({ concurrencyStamp: 'saved', values });
  } finally {
    store.dispatch(api.util.resetApiState());
  }
});
