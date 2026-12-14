import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { act, render, waitFor } from '@testing-library/react';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import confirmPopupReducer from 'src/redux/confirmPopup/confirmPopupSlice';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import globalStateReducer, { setCurrentYear } from 'src/redux/globalState/globalSlice';

import LeaveApprovals from './leave-approvals';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

vi.mock('src/components/customizabaleTable', () => ({ default: () => null }));
vi.mock('./leave-calender', () => ({ LeaveRequestForm: () => null }));
vi.mock('src/screens/hr/hooks/useAcademicOrganizationOptions', () => ({
  useAcademicOrganizationOptions: () => ({ byId: {} }),
}));

it('waits for the academic year before requesting leave approvals', async () => {
  const requestedYearIds: (string | null)[] = [];
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(null)),
    http.get('*/api/leave-management', ({ request }) => {
      requestedYearIds.push(new URL(request.url).searchParams.get('academicYearId'));
      return HttpResponse.json({ items: [], totalCount: 0 });
    })
  );
  const store = configureStore({
    reducer: {
      [api.reducerPath]: api.reducer,
      auth: () => ({ employee: null }),
      confirmPopup: confirmPopupReducer,
      globalState: globalStateReducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware),
  });
  const screen = render(
    <Provider store={store}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <LeaveApprovals showBreadcrumbs={false} />
      </LocalizationProvider>
    </Provider>
  );

  try {
    const initialLeaveQueries = Object.values(store.getState()[api.reducerPath].queries).filter(
      (query) => query?.endpointName === 'getLeaveRequests'
    );
    expect(initialLeaveQueries).toHaveLength(0);

    const calendarYear = new Date().getFullYear();
    act(() => {
      store.dispatch(
        setCurrentYear({
          id: 'school-year-1',
          startDate: `${calendarYear}-01-01`,
          endDate: `${calendarYear}-12-31`,
        })
      );
    });

    await waitFor(() => expect(requestedYearIds).toEqual(['school-year-1']));
  } finally {
    screen.unmount();
    store.dispatch(api.util.resetApiState());
  }
});
