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

const captureLeaveTable = vi.hoisted(() => vi.fn());

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

vi.mock('src/components/customizabaleTable', () => ({
  default: (props: unknown) => {
    captureLeaveTable(props);
    return null;
  },
}));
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
      return HttpResponse.json({
        items: [{
          id: 'marked-leave',
          employeeId: 'synthetic-staff',
          employeeName: 'Synthetic staff',
          mediumStageName: 'Synthetic division',
          status: 'Pending',
          shiftHalf: 'First',
          startDate: '2026-03-09',
          endDate: '2026-03-09',
        }],
        totalCount: 1,
      });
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
    await waitFor(() => expect(captureLeaveTable).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: [expect.objectContaining({ id: 'marked-leave', shiftHalf: 'First' })] })
    ));
  } finally {
    screen.unmount();
    store.dispatch(api.util.resetApiState());
  }
});
