import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';

import { admissionPaymentApi } from './admission-payment-api';
import { createDocumentTestStore } from './document-test-fixture';

vi.hoisted(() => { process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000'; });
let store: ReturnType<typeof createDocumentTestStore>;
beforeEach(() => {
  clearCachedAuthSession();
  store = createDocumentTestStore();
  mswServer.use(http.get('*/api/auth/session', () => HttpResponse.json(null)));
});
afterEach(() => {
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
});

it('keeps the scoped historical Payment summary read', async () => {
  const response = {
    applicationId: 'app-1', stageId: 'stage-1', paymentStageEnabled: true, isActive: true,
    currency: 'INR', status: 'collectionPending', concurrencyStamp: 'next',
    transactions: [], blockers: [], canRecord: false, canStartOnlinePayment: false,
    canVerify: false, canWaive: false, canReverse: false, canComplete: false,
  };
  mswServer.use(
    http.get('*/api/student/enrollment/admissions/payments/applications/app-1/stages/stage-1',
      () => HttpResponse.json({ data: response }))
  );
  const query = store.dispatch(admissionPaymentApi.endpoints.getAdmissionPaymentStage.initiate({
    applicationId: 'app-1', stageId: 'stage-1',
  }));
  expect(await query.unwrap()).toEqual(response);
  query.unsubscribe();
});
