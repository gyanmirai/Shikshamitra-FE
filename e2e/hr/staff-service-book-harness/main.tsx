import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { CssBaseline } from '@mui/material';
import { createRoot } from 'react-dom/client';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { defaultSettings } from 'src/components/settings/config-settings';
import StaffServiceBook from 'src/screens/hr/employee/staff-service-book';

const { search } = window.location;
const auth = {
  permissions: [
    ...(search === '?readOnly=1' ? ['View'] : ['View', 'Edit']).map(
      (action) => `HR.Employee.EmployeeList.${action}`
    ),
    ...(search === '?payroll=1'
      ? ['View', 'Adjustments'].map((action) => `HR.PayrollManagement.RunPayroll.${action}`)
      : []),
  ].map((name) => ({ name, isGranted: true })),
};
const store = configureStore({
  reducer: {
    auth: (state = auth) => state,
    confirmPopup: (state = { isChanges: false }) => state,
    [api.reducerPath]: api.reducer,
  },
  middleware: (getDefault) => getDefault().concat(api.middleware),
});

createRoot(document.getElementById('root')!).render(
  <ThemeProvider theme={createTheme(defaultSettings)}>
    <CssBaseline />
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <Provider store={store}>
        <StaffServiceBook employeeId="synthetic-staff" />
      </Provider>
    </LocalizationProvider>
  </ThemeProvider>
);
