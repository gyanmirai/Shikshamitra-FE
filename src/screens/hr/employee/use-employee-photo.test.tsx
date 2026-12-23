import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { primeTenantSession, clearCachedAuthSession } from 'src/redux/session-cache';

import { useEmployeePhoto, EmployeePhotoContext } from './use-employee-photo';
import { personalInformationInitialValues } from './personal-info-initial-values';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const user = { tenantid: 'school', sub: 'staff', exp: 4000000000 };
const store = configureStore({
  reducer: { [api.reducerPath]: api.reducer, auth: () => ({ user }) },
  middleware: (defaults) => defaults().concat(api.middleware),
});

function Editor({ id, present }: { id: string; present: boolean }) {
  const photo = useEmployeePhoto(id, present);
  return <output>{photo.failed ? 'unavailable' : photo.url || 'empty'}</output>;
}

function Header() {
  const photo = useEmployeePhoto('employee', true, 'private/blob.png');
  return (
    <EmployeePhotoContext.Provider value={photo}>
      <Editor id="employee" present />
    </EmployeePhotoContext.Provider>
  );
}

afterEach(() => {
  cleanup();
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
  vi.restoreAllMocks();
});

it('shares one authorized preview and keeps storage keys, bytes and object URLs out of form data and cache', async () => {
  primeTenantSession({ accessToken: 'synthetic-token', profile: user });
  const received = vi.fn();
  mswServer.use(
    http.get('*/api/employees/employee/profile-picture', ({ request }) => {
      received(request.headers.get('authorization'));
      return new HttpResponse('synthetic-image', { headers: { 'Content-Type': 'image/png' } });
    })
  );
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  const values = personalInformationInitialValues({
    id: 'employee',
    thumbnailPicture: 'private/blob.png',
  });
  expect(values).toMatchObject({ photo: '', photoFile: null, hasProfilePicture: true });
  const view = render(
    <Provider store={store}>
      <Header />
    </Provider>
  );
  expect(await screen.findByText('blob:preview')).toBeVisible();
  expect(received).toHaveBeenCalledExactlyOnceWith('Bearer synthetic-token');
  const state = JSON.stringify(store.getState());
  expect(state).not.toContain('blob:preview');
  expect(state).not.toContain('private/blob.png');
  expect(state).not.toContain('synthetic-image');
  view.unmount();
  expect(revoke).toHaveBeenCalledWith('blob:preview');
});

it('skips unsaved or photo-less staff and tolerates a missing stored image', async () => {
  primeTenantSession({ accessToken: 'synthetic-token', profile: user });
  const received = vi.fn();
  mswServer.use(
    http.get('*/api/employees/:id/profile-picture', ({ params }) => {
      received(params.id);
      return new HttpResponse(null, { status: 404 });
    })
  );
  render(
    <Provider store={store}>
      <Editor id="" present />
      <Editor id="empty" present={false} />
      <Editor id="broken" present />
    </Provider>
  );
  expect(await screen.findByText('unavailable')).toBeVisible();
  expect(received).toHaveBeenCalledExactlyOnceWith('broken');
});

it('does not send a photo request with credentials from another school', async () => {
  primeTenantSession({ accessToken: 'synthetic-token', profile: { ...user, tenantid: 'other' } });
  const fetch = vi.spyOn(globalThis, 'fetch');
  render(
    <Provider store={store}>
      <Editor id="employee" present />
    </Provider>
  );
  await waitFor(() => expect(screen.getByText('unavailable')).toBeVisible());
  expect(fetch).not.toHaveBeenCalled();
});
