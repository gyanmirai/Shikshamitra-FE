import React from 'react';
import { createRoot } from 'react-dom/client';
import CustomDialog from 'src/components/customDialog';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { Box, Alert, Button, CssBaseline, Typography } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { financePermissions } from 'src/constants/finance-menu';
import RefundForm from 'src/screens/finance/feeRefund/NewRefundForm/RefundForm';
import RefundRemarksForm from 'src/screens/finance/feeRefund/Components/RefundRemarksForm';
import RefundWorklist from 'src/screens/finance/feeRefund/Components/RefundWorklist';
import FeeRefundReasonApprovalForm from 'src/screens/finance/feeRefund/Components/FeeRefuncRejectApproveForm';
import 'simplebar-react/dist/simplebar.min.css';
import type { IStudentFeeData } from 'src/screens/finance/feeRefund/type';
import {
  getSavedRefund,
  getLiveContext,
  getSubmittedRefund,
  initializeLiveContext,
} from './mock-api';

const store = configureStore({
  reducer: () => ({
    confirmPopup: { isChanges: false },
    globalState: {
      currentYear: {
        id: getLiveContext()?.academicYearId ?? 'year',
        name: '2026–27',
        startDate: '2026-04-01',
        endDate: '2027-03-31',
      },
    },
    auth: {
      permissions: [
        { name: financePermissions.fees.refundActions.approve, isGranted: true },
        { name: financePermissions.fees.refundActions.process, isGranted: true },
      ],
    },
  }),
});

function Fixture() {
  const liveContext = getLiveContext();
  const requestView = new URLSearchParams(window.location.search).get('view') === 'approved';
  const worklistView = new URLSearchParams(window.location.search).get('view') === 'worklist';
  const [saved, setSaved] = React.useState(false);
  const [viewRefund, setViewRefund] = React.useState(requestView);
  const [approval, setApproval] = React.useState<IStudentFeeData | null>(null);
  const [confirmedApproval, setConfirmedApproval] = React.useState<unknown>(null);
  return (
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <CssBaseline />
        <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <Alert severity="info">
            {liveContext
              ? 'Local API regression harness · Disposable synthetic database writes.'
              : 'Local regression harness · Synthetic student, receipt and payment data. No backend writes.'}
          </Alert>
          <Typography variant="h5" sx={{ p: 2 }}>
            {worklistView
              ? 'Fee refunds'
              : requestView
                ? 'Refund Request Details'
                : 'Add Refund Request'}
          </Typography>
          <Button onClick={() => setViewRefund(true)}>View synthetic refund request</Button>
          {confirmedApproval !== null && (
            <output aria-label="Submitted approval payload">
              {JSON.stringify(confirmedApproval)}
            </output>
          )}
          {saved && (
            <>
              <Alert severity="success">
                {liveContext
                  ? 'Local API refund request saved.'
                  : 'Synthetic cash refund completed.'}
              </Alert>
              <output
                aria-label="Submitted refund payload"
                style={{ overflowWrap: 'anywhere', minWidth: 0 }}
              >
                {JSON.stringify(getSubmittedRefund())}
              </output>
              {liveContext && (
                <output
                  aria-label="Saved API refund"
                  style={{ overflowWrap: 'anywhere', minWidth: 0 }}
                >
                  {JSON.stringify(getSavedRefund())}
                </output>
              )}
            </>
          )}
          {worklistView && (
            <RefundWorklist
              filters={
                {
                  isReady: true,
                  boards: [],
                  mediums: [],
                  classOptions: [],
                  divisionOptions: [],
                  selectedBoard: '',
                  selectedMedium: '',
                  selectedStandardId: '',
                  selectedDivisionId: '',
                  filterPayload: {},
                  setSelectedBoard: () => undefined,
                  setSelectedMedium: () => undefined,
                  setSelectedStandardId: () => undefined,
                  setSelectedDivisionId: () => undefined,
                } as any
              }
              onView={() => setViewRefund(true)}
              onEdit={() => undefined}
              onApprove={setApproval}
              onReject={() => undefined}
              onRecord={() => undefined}
              onReplace={() => undefined}
              onReturn={() => undefined}
            />
          )}
          {!requestView && !worklistView && (
            <Box sx={{ flex: 1, minHeight: 0 }}>
              <RefundForm
                defaultBoardId="board"
                defaultMediumId="medium"
                defaultStandardId="class"
                defaultDivisionId="division"
                onCancel={(_, submitted) => setSaved(submitted)}
              />
            </Box>
          )}
          <CustomDialog open={!!approval} title="Approve Request" handleClose={() => setApproval(null)}>
            {approval && (
              <FeeRefundReasonApprovalForm
                mode="Approve"
                student={approval}
                academicYearId="year"
                defaultExpenseCategoryId={approval._defaultExpenseCategoryId}
                cashRefund={approval.requestOrigin !== 'Parent' && approval.refundMethod === 'Cash'}
                parentRequest={approval.requestOrigin === 'Parent' ? {
                  method: approval.refundMethod,
                  reason: approval.reason,
                  paymentDetails: approval.paymentDetails,
                  allowedPayoutMethods: approval._allowedPayoutMethods,
                  canPayCash: true,
                } : undefined}
                onClose={(_, submitted, notes, routing, parentDetails) => {
                  if (submitted) setConfirmedApproval({ notes, ...routing, ...parentDetails });
                  setApproval(null);
                }}
              />
            )}
          </CustomDialog>
          <RefundRemarksForm
            open={{ value: viewRefund } as any}
            onClose={() => setViewRefund(false)}
            onApprove={(row) => row && setApproval(row)}
            onReject={() => undefined}
            student={{
              id: 1,
              name: 'Synthetic Student',
              board: 'Synthetic Board',
              medium: 'English',
              class: 'VIII',
              division: 'A',
              grNo: '1001',
              rollNo: '5',
              totalPaidFees: 15000,
              totalPendingFees: 0,
              status: 7,
              _refundRequestId: 'refund-1',
            }}
          />
        </Box>
      </ThemeProvider>
    </Provider>
  );
}

initializeLiveContext()
  .then(() => {
    store.dispatch({ type: 'fixture/live-context-ready' });
    createRoot(document.getElementById('root')!).render(<Fixture />);
  })
  .catch(() => {
    createRoot(document.getElementById('root')!).render(<p>Local API test server unavailable.</p>);
  });
