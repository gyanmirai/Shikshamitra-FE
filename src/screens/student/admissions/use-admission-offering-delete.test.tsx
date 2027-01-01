import type { PropsWithChildren } from 'react';
import type { AdmissionOfferingListItem } from 'src/redux/student/admissions/admission-offerings-api';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { shikshaMitraToast } from 'src/components/toast';
import { setPermissions } from 'src/redux/auth/authSlice';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { admissionOfferingsApi } from 'src/redux/student/admissions/admission-offerings-api';
import { createDocumentTestStore } from 'src/redux/student/admissions/document-test-fixture';
import { admissionSettingsDeletionApi } from 'src/redux/student/admissions/admission-settings-deletion-api';
import {
  act,
  render,
  screen,
  cleanup,
  waitFor,
  fireEvent,
  renderHook,
} from '@testing-library/react';

import { useAdmissionOfferingActions } from './use-admission-offering-actions';
import { AdmissionSettingsDeleteDialog } from './admission-settings-delete-dialog';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

const path = '*/api/student/enrollment/admissions/offerings';
const reviewPath = '*/api/student/enrollment/admissions/settings-deletion/offering/offering-1';
const row = { id: 'offering-1' } as AdmissionOfferingListItem;
const listInput = { admissionCycleId: 'cycle-1' };
const { getAdmissionOfferings, getAdmissionOffering } = admissionOfferingsApi.endpoints;
const { getAdmissionSettingsDeletionReview, deleteAdmissionSetting } =
  admissionSettingsDeletionApi.endpoints;

let store: ReturnType<typeof createDocumentTestStore>;

beforeEach(() => {
  vi.clearAllMocks();
  clearCachedAuthSession();
  store = createDocumentTestStore();
  store.dispatch(
    setPermissions([{ name: 'Students.Admissions.Offerings.Delete', isGranted: true }])
  );
  mswServer.use(http.get('*/api/auth/session', () => HttpResponse.json(null)));
});

afterEach(() => {
  cleanup();
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
});

it.each([false, true])(
  'refreshes the list after delete without requesting the deleted details (previously viewed: %s)',
  async (previouslyViewed) => {
    let deleted = false;
    const requests: string[] = [];
    const deleteStamps: (string | null)[] = [];
    mswServer.use(
      http.get(path, () => {
        requests.push('list');
        return HttpResponse.json({ items: deleted ? [] : [row], totalCount: deleted ? 0 : 1 });
      }),
      http.get(`${path}/${row.id}`, () => {
        requests.push(deleted ? 'detail after delete' : 'detail');
        return deleted
          ? new HttpResponse(null, { status: 404 })
          : HttpResponse.json({ ...row, concurrencyStamp: 'latest-stamp' });
      }),
      http.get(reviewPath, () => {
        requests.push('review');
        return HttpResponse.json({
          target: {
            id: row.id,
            kind: 'offering',
            label: 'Admission Offering',
            name: 'Regular intake',
            concurrencyStamp: 'latest-stamp',
          },
          canDelete: true,
          dependencies: [],
          records: [],
        });
      }),
      http.delete(reviewPath, ({ request }) => {
        requests.push('delete');
        deleteStamps.push(new URL(request.url).searchParams.get('concurrencyStamp'));
        deleted = true;
        return new HttpResponse(null, { status: 200 });
      })
    );

    await store.dispatch(getAdmissionOfferings.initiate(listInput)).unwrap();
    const { result } = renderHook(() => useAdmissionOfferingActions(null), {
      wrapper: ({ children }: PropsWithChildren) => <Provider store={store}>{children}</Provider>,
    });
    if (previouslyViewed) {
      await act(async () => result.current.openDetailed('view', row));
      act(() => result.current.closeDetails());
    }

    const target = { kind: 'offering', id: row.id } as const;
    const current = await store
      .dispatch(getAdmissionSettingsDeletionReview.initiate(target))
      .unwrap();
    await store
      .dispatch(
        deleteAdmissionSetting.initiate({
          ...target,
          concurrencyStamp: current.target.concurrencyStamp,
        })
      )
      .unwrap();
    await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));

    expect(requests).toEqual([
      'list',
      ...(previouslyViewed ? ['detail'] : []),
      'review',
      'delete',
      'list',
    ]);
    expect(deleteStamps).toEqual(['latest-stamp']);
    expect(getAdmissionOfferings.select(listInput)(store.getState()).data?.items).toEqual([]);
    expect(getAdmissionOffering.select(row.id)(store.getState()).data).toBeUndefined();
  }
);

it.each(['review', 'confirm'] as const)(
  'reconciles the table when an offering disappears before %s',
  async (when) => {
    const target = { kind: 'offering', id: row.id } as const;
    let removed = false;
    const missing = () =>
      HttpResponse.json(
        {
          title: 'Resource not found',
          status: 404,
          detail: 'There is no entity AdmissionOffering with id = offering-1!',
        },
        { status: 404 }
      );
    const remove = vi.fn(() => {
      removed = true;
      return missing();
    });
    mswServer.use(
      http.get(path, () =>
        HttpResponse.json({ items: removed ? [] : [row], totalCount: removed ? 0 : 1 })
      ),
      http.get(reviewPath, () =>
        removed
          ? missing()
          : HttpResponse.json({
              target: {
                ...target,
                label: 'Admission offering',
                name: 'ADM-CLASS-10',
                concurrencyStamp: 'latest-stamp',
              },
              canDelete: true,
              dependencies: [],
              records: [],
            })
      ),
      http.delete(reviewPath, remove)
    );
    await store.dispatch(getAdmissionOfferings.initiate(listInput)).unwrap();
    removed = when === 'review';
    const close = vi.fn();
    render(
      <Provider store={store}>
        <AdmissionSettingsDeleteDialog target={target} onClose={close} />
      </Provider>
    );

    if (when === 'confirm') {
      const dialog = await screen.findByRole('dialog', { name: 'Delete Admission Offering?' });
      await waitFor(() =>
        expect(dialog).toHaveTextContent(
          'Are you sure you want to delete ADM-CLASS-10? This action cannot be undone.'
        )
      );
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    }

    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    await waitFor(() =>
      expect(getAdmissionOfferings.select(listInput)(store.getState()).data?.items).toEqual([])
    );
    expect(remove).toHaveBeenCalledTimes(when === 'confirm' ? 1 : 0);
    expect(shikshaMitraToast.warning).toHaveBeenCalledExactlyOnceWith({
      message: 'This admission offering is no longer available. Refreshing the list.',
    });
    expect(shikshaMitraToast.error).not.toHaveBeenCalled();
    expect(shikshaMitraToast.success).not.toHaveBeenCalled();
  }
);

it('keeps the offering and refreshes its review after a delete conflict', async () => {
  const target = { kind: 'offering', id: row.id } as const;
  const name = 'ADM-CLASS-10';
  const list = vi.fn(() => HttpResponse.json({ items: [row], totalCount: 1 }));
  let conflicted = false;
  const review = vi.fn(() =>
    HttpResponse.json({
      target: { ...target, name, label: 'Admission offering', concurrencyStamp: 'latest-stamp' },
      canDelete: !conflicted,
      blockedReason: conflicted ? 'An application has used this offering.' : undefined,
      dependencies: [],
      records: [],
    })
  );
  mswServer.use(
    http.get(path, list),
    http.get(reviewPath, review),
    http.delete(reviewPath, () => {
      conflicted = true;
      return HttpResponse.json(
        { detail: 'The offering changed. Review it again.' },
        { status: 409 }
      );
    })
  );
  await store.dispatch(getAdmissionOfferings.initiate(listInput)).unwrap();
  const close = vi.fn();
  render(
    <Provider store={store}>
      <AdmissionSettingsDeleteDialog target={target} onClose={close} />
    </Provider>
  );
  const deleteButton = await screen.findByRole('button', { name: 'Delete' });
  await waitFor(() => expect(deleteButton).toBeEnabled());
  fireEvent.click(deleteButton);

  await waitFor(() => expect(review).toHaveBeenCalledTimes(2));
  expect(screen.getByRole('dialog', { name: 'Delete Admission Offering?' })).toBeInTheDocument();
  expect(deleteButton).toBeDisabled();
  expect(list).toHaveBeenCalledOnce();
  expect(close).not.toHaveBeenCalled();
  expect(shikshaMitraToast.error).toHaveBeenCalledExactlyOnceWith({
    message: 'The offering changed. Review it again.',
  });
  expect(shikshaMitraToast.success).not.toHaveBeenCalled();
});
