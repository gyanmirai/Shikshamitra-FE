import { it, expect, describe } from 'vitest';

import { financeNotificationHref, financeNotificationView } from './notification-workspace';

describe('Finance notification navigation', () => {
  it('preserves the original route and maps existing category links', () => {
    expect(financeNotificationHref('history')).toBe('/finance/finance-notification?view=history');
    expect(financeNotificationView(new URLSearchParams('tab=reconciliation'))).toEqual({
      view: 'rules',
      eventKey: 'Finance.Payment.PendingVerification',
    });
  });

  it('ignores unrelated events and unsupported views', () => {
    expect(financeNotificationView(new URLSearchParams('view=send&event=Academic.Result.Published'))).toEqual({
      view: 'rules',
      eventKey: '',
    });
  });

  it.each(['Finance.Fee.DueSoon', 'Finance.Fee.Overdue'])('opens reminder history for %s', (eventKey) => {
    expect(financeNotificationView(new URLSearchParams({ view: 'history', event: eventKey }))).toEqual({
      view: 'history',
      eventKey,
    });
  });
});
