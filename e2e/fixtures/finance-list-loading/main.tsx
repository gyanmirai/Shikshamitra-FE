import 'simplebar-react/dist/simplebar.min.css';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import AddIcon from '@mui/icons-material/Add';
import { Box, Button, Stack, Typography, CssBaseline } from '@mui/material';
import { ThemeProvider, useColorScheme } from '@mui/material/styles';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { financePermissions } from 'src/constants/finance-menu';
import RefundWorklist from 'src/screens/finance/feeRefund/Components/RefundWorklist';
import ChargesTable from 'src/screens/finance/ChargesManagement/Components/ChargesManage/Component/ChargesTable';
import StudentConcessionTable from 'src/screens/finance/Concession/Components/StudentConcessionTable';
import AdjustmentTable from 'src/screens/finance/adjustments/components/AdjustmentTable';
import {
  useFinanceAcademicFilters,
  resolveRequests,
  refreshRequests,
  finishReferences,
  changeScope,
} from './mock-api';
const noop = () => undefined;
const grants = [
  financePermissions.fees.refund,
  financePermissions.fees.concessions,
  financePermissions.fees.charges,
  financePermissions.fees.adjustment,
]
  .filter(Boolean)
  .flatMap((base) => [base + '.View', base + '.Add']);
grants.push(
  ...Object.values(financePermissions.fees.refundActions),
  ...Object.values(financePermissions.fees.concessionActions),
  ...Object.values(financePermissions.fees.chargeActions)
);
const store = configureStore({
  reducer: () => ({
    globalState: { currentYear: { id: 'year' } },
    auth: {
      permissionsInitialized: true,
      loading: false,
      user: { sub: 'viewer', role: 'staff' },
      permissions: grants.map((name) => ({ name, isGranted: true })),
    },
    confirmPopup: { isChanges: false },
  }),
});
function Fixture() {
  const [view, setView] = React.useState('Refunds');
  const [selectedChargeTab, setSelectedChargeTab] = React.useState<string | number>(0);
  const filters = useFinanceAcademicFilters();
  const { setMode } = useColorScheme();
  return (
    <Box
      component="main"
      sx={{ height: '100dvh', p: 1, display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}
    >
      <Typography variant="caption">
        Synthetic loading verification. Production components, no backend writes.
      </Typography>
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
        {['Refunds', 'Adjustments', 'Concessions', 'Charges'].map((name) => (
          <Button
            key={name}
            onClick={() => setView(name)}
            variant={name === view ? 'contained' : 'outlined'}
          >
            {name}
          </Button>
        ))}
        <Button onClick={resolveRequests}>Resolve request</Button>
        <Button onClick={refreshRequests}>Refresh request</Button>
        <Button onClick={finishReferences}>Resolve class and division</Button>
        <Button onClick={changeScope}>Change medium</Button>
        <Button onClick={() => setMode('light')}>Light</Button>
        <Button onClick={() => setMode('dark')}>Dark</Button>
      </Stack>
      <Typography variant="h5">{view}</Typography>
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        {view === 'Refunds' && (
          <RefundWorklist
            filters={filters as any}
            onView={noop}
            onEdit={noop}
            onApprove={noop}
            onReject={noop}
            onRecord={noop}
            onReplace={noop}
            onReturn={noop}
          />
        )}
        {view === 'Charges' && (
          <ChargesTable
            primaryAction={
              <Button aria-label="Add Charge" startIcon={<AddIcon />} size="small" variant="contained">
                Charge
              </Button>
            }
            academicFilters={filters as any}
            selectedTab={selectedChargeTab}
            setSelectedTab={setSelectedChargeTab}
            onView={noop}
            onEdit={noop}
            onApprove={noop}
            onReject={noop}
            onVoid={noop}
            onRemove={noop}
          />
        )}
        {view === 'Concessions' && (
          <StudentConcessionTable
            academicFilters={filters as any}
            onReject={noop}
            onAddConcession={noop}
            onViewConcession={noop}
          />
        )}
        {view === 'Adjustments' && (
          <AdjustmentTable academicFilters={filters as any} onView={noop} />
        )}
      </Box>
    </Box>
  );
}
createRoot(document.getElementById('root')!).render(
  <Provider store={store}>
    <ThemeProvider
      theme={createTheme(defaultSettings)}
      defaultMode="light"
      modeStorageKey="finance-loading-fixture"
    >
      <CssBaseline />
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <Fixture />
      </LocalizationProvider>
    </ThemeProvider>
  </Provider>
);
