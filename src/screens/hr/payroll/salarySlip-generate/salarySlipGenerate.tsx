'use client';

import type { RootState } from 'src/redux/store';
import type { PayslipDocument } from 'src/redux/hr/payslip-api';

import dayjs from 'dayjs';
import dynamic from 'next/dynamic';
import { useSelector } from 'react-redux';
import { useReactToPrint } from 'react-to-print';
import { DatePicker } from '@mui/x-date-pickers';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import { useRef, useState, useEffect, useCallback } from 'react';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useLazyGetPayslipDocumentPdfQuery } from 'src/redux/hr/payslip-api';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import { Box, Stack, Alert, Button, Skeleton, Typography } from '@mui/material';

import { PayslipHistory } from './payslip-history';
import { usePayslipSend } from './use-payslip-send';
import { usePayslipActions } from './use-payslip-actions';
import { buildPayslipSelection } from './payslip-selection';
import { usePayslipDocuments } from './use-payslip-documents';
import PayslipCorrectionDialog from './payslip-correction-dialog';
import { usePayrollMonth } from '../payroll-cycle/use-payroll-month';
import PayslipAvailabilityNotice from './payslip-availability-notice';
import { usePayslipEmployeeSearch } from './use-payslip-employee-search';
import PayslipDocumentActionDialog from './payslip-document-action-dialog';
import EmployeeAccountEmailAction from '../../employee/employee-account-email-action';

const PayslipPdfViewer = dynamic(() => import('./payslip-pdf-viewer'), { ssr: false });

export default function PaySlipGenerationScreen({
  hideHeading = false,
  issuedSelection,
}: {
  hideHeading?: boolean;
  issuedSelection?: { employeeId: string; employeeName: string; monthYear: string };
}) {
  const printContentRef = useRef<HTMLDivElement>(null);
  const printButtonRef = useRef<HTMLButtonElement>(null);
  const retrySelection = useRef<string | null>(null);
  const [renderedPdfUrl, setRenderedPdfUrl] = useState<string | null>(null);
  const [printError, setPrintError] = useState(false);
  const printPdf = useReactToPrint({
    contentRef: printContentRef,
    documentTitle: 'Payslip',
    pageStyle: '@page { size: A4; margin: 0; } @media print { body { margin: 0; } }',
    onPrintError: () => setPrintError(true),
  });
  const [staff, setEmployee] = useState<{ id: string; label: string } | null>(null);
  const [payrollMonth, setMonth] = usePayrollMonth();
  const employee = issuedSelection
    ? { id: issuedSelection.employeeId, label: issuedSelection.employeeName }
    : staff;
  const month = issuedSelection ? dayjs(`${issuedSelection.monthYear}-01`) : payrollMonth;
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canView = hasGrantedPermission(
    permissions,
    `${hrPermissions.payroll.generateSalarySlip}.View`
  );
  const canSend = hasGrantedPermission(
    permissions,
    `${hrPermissions.payroll.generateSalarySlip}.Add`
  );
  const canViewPayroll = hasGrantedPermission(
    permissions,
    `${hrPermissions.payroll.runPayroll}.View`
  );
  const canCorrect =
    canSend &&
    canViewPayroll &&
    hasGrantedPermission(permissions, hrPermissions.payroll.runPayrollAdjustments);
  const canReviewCorrection =
    canCorrect && hasGrantedPermission(permissions, `${hrPermissions.payroll.runPayroll}.Add`);
  const canApplyCorrection =
    canView &&
    canViewPayroll &&
    hasGrantedPermission(permissions, hrPermissions.payroll.runPayrollLock);
  const [correctionDocument, setCorrectionDocument] = useState<PayslipDocument | null>(null);
  const fetchEmployees = usePayslipEmployeeSearch();
  const selection = buildPayslipSelection(employee?.id, month);
  const documents = usePayslipDocuments(selection, canView);
  const {
    versions,
    documentStatusKnown,
    currentDocument,
    slips,
    selectionKey,
    unknownDocumentStatus,
    slip,
    displayedDocument,
    viewingCurrent,
    deliveries,
    documentAccessDenied,
    canReadDocument,
  } = documents;
  const canMutateCurrent = canReadDocument && canSend && viewingCurrent;
  const editableDocument =
    canReadDocument && displayedDocument?.isCurrent && !currentDocument?.paymentExceptionPending
      ? currentDocument
      : undefined;
  const {
    sending,
    resendConfirmation,
    setResendConfirmation,
    previousAttempts,
    sendBlocked,
    handleSend,
  } = usePayslipSend({ currentDocument, canMutateCurrent, deliveries });
  const [action, setAction] = useState<{
    document: PayslipDocument;
    mode: 'payment' | 'replace';
  } | null>(null);
  const dialogOpener = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (
      action ||
      correctionDocument ||
      resendConfirmation ||
      !documentStatusKnown ||
      !dialogOpener.current
    )
      return undefined;
    const frame = requestAnimationFrame(() => {
      const target = dialogOpener.current;
      if (!target?.isConnected) {
        dialogOpener.current = null;
        return;
      }
      if (target.disabled) return;
      dialogOpener.current = null;
      if (document.activeElement === document.body) target.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [action, correctionDocument, resendConfirmation, documentStatusKnown]);
  const [loadDocument] = useLazyGetPayslipDocumentPdfQuery();
  const currentDocumentId = displayedDocument?.id;
  const loadPdf = useCallback(async () => {
    if (currentDocumentId) return loadDocument(currentDocumentId).unwrap();
    return null;
  }, [currentDocumentId, loadDocument]);
  const documentKey = canReadDocument ? (displayedDocument?.id ?? null) : null;
  const actions = usePayslipActions({
    selectionKey: documentKey,
    loadPdf: documentKey ? loadPdf : null,
    fileName: `Payslip_${month?.format('YYYY-MM') ?? ''}_R${displayedDocument?.revision ?? ''}.pdf`,
  });
  useEffect(() => {
    if (!retrySelection.current) return undefined;
    if (retrySelection.current !== selectionKey || !canView) {
      retrySelection.current = null;
      return undefined;
    }
    if (!documentStatusKnown || (currentDocument && !slips.isSuccess) || documentAccessDenied)
      return undefined;
    const hasDocument = !!displayedDocument || !!slip;
    if (hasDocument && (!actions.pdfUrl || renderedPdfUrl !== actions.pdfUrl)) return undefined;
    const frame = requestAnimationFrame(() => {
      retrySelection.current = null;
      const target = hasDocument
        ? printButtonRef.current
        : document.getElementById('payslip-staff-member');
      if (document.activeElement === document.body) target?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [
    selectionKey,
    canView,
    documentStatusKnown,
    slips.isSuccess,
    documentAccessDenied,
    displayedDocument,
    currentDocument,
    slip,
    actions.pdfUrl,
    renderedPdfUrl,
  ]);
  const documentActionDisabledReason = (documentId: string, allowed = canSend) => {
    if (!canView || !allowed) return 'You do not have permission to change payslips.';
    if (versions.isFetching) return 'Refreshing payslip status.';
    if (!documentStatusKnown) return 'Refresh the payslip before saving.';
    if (currentDocument?.id !== documentId)
      return 'This revision is no longer current. Close this form to select the current revision.';
    if (currentDocument.paymentExceptionPending)
      return 'Resolve the payment issue in Salary payments before changing this payslip.';
    return null;
  };
  const retryDocumentStatus =
    versions.isError && canView
      ? () => {
          versions.refetch();
        }
      : undefined;

  return (
    <Stack spacing={1} sx={{ minWidth: 0 }}>
      {!hideHeading && (
        <CustomBreadcrumbs
          heading="Payslips"
          links={[
            {
              name: 'Payroll Management',
              href: `${hrPaths.payroll.root}?month=${month.format('YYYY-MM')}`,
            },
            { name: 'Payslips' },
          ]}
        />
      )}
      {!canView ? (
        <HrNotice role="alert" severity="info">
          You do not have access to payslips.
        </HrNotice>
      ) : (
        <>
          {!issuedSelection && (
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={1}
              alignItems={{ md: 'center' }}
              sx={{ px: 1 }}
            >
              <PaginatedSearchSelect
                id="payslip-staff-member"
                label="Staff member"
                value={employee}
                size="small"
                sx={{ width: { xs: '100%', md: 320 } }}
                minChars={2}
                debounceMs={400}
                fetchOptions={fetchEmployees}
                filterOptions={(options) => options}
                onChange={(_, value) => setEmployee(value)}
                getOptionLabel={(option: { label: string }) => option.label}
                isOptionEqualToValue={(option, value) => option.id === value.id}
              />
              <DatePicker
                label="Pay period"
                views={['month', 'year']}
                value={month}
                onChange={setMonth}
                slotProps={{ textField: { size: 'small' } }}
                sx={{ width: { xs: '100%', md: 220 } }}
              />
            </Stack>
          )}
          <Stack
            role="group"
            aria-label="Payslip actions"
            direction="row"
            spacing={1}
            useFlexGap
            sx={{
              flexWrap: 'wrap',
              position: 'sticky',
              top: 0,
              zIndex: 1,
              bgcolor: 'background.paper',
              px: 1,
              py: 1,
              borderBottom: 1,
              borderColor: 'divider',
            }}
          >
            <Button
              ref={printButtonRef}
              size="small"
              disabled={!actions.pdfUrl || renderedPdfUrl !== actions.pdfUrl}
              onClick={() => {
                setPrintError(false);
                printPdf();
              }}
            >
              Print
            </Button>
            <Button
              size="small"
              variant="outlined"
              disabled={!actions.pdfUrl}
              onClick={actions.handleDownload}
            >
              Download
            </Button>
            <Button
              size="small"
              variant="contained"
              disabled={sendBlocked}
              onClick={(event) => {
                if (previousAttempts.length && currentDocument) {
                  dialogOpener.current = event.currentTarget;
                  setResendConfirmation(currentDocument.id);
                } else handleSend();
              }}
            >
              {previousAttempts.length ? 'Resend' : 'Send'}
            </Button>
            {editableDocument && canSend && (
              <>
                {editableDocument.paymentStatus === 'Finalized' && (
                  <Button
                    size="small"
                    disabled={!canMutateCurrent}
                    onClick={(event) => {
                      dialogOpener.current = event.currentTarget;
                      setAction({ document: editableDocument, mode: 'payment' });
                    }}
                  >
                    Record payment
                  </Button>
                )}
                <Button
                  size="small"
                  disabled={!canMutateCurrent}
                  onClick={(event) => {
                    dialogOpener.current = event.currentTarget;
                    setAction({ document: editableDocument, mode: 'replace' });
                  }}
                >
                  Replace document details
                </Button>
              </>
            )}
            {editableDocument &&
              (canCorrect || canApplyCorrection) &&
              ['Finalized', 'Paid'].includes(editableDocument.paymentStatus) && (
                <Button
                  size="small"
                  disabled={!viewingCurrent}
                  onClick={(event) => {
                    dialogOpener.current = event.currentTarget;
                    setCorrectionDocument(editableDocument);
                  }}
                >
                  {canCorrect ? 'Correct payroll' : 'Review correction'}
                </Button>
              )}
          </Stack>
          {canReadDocument && displayedDocument && (
            <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
              Revision {displayedDocument.revision} ·{' '}
              {documentStatusKnown
                ? displayedDocument.isCurrent
                  ? 'Current'
                  : 'Replaced'
                : unknownDocumentStatus}
              {documentStatusKnown && (
                <>
                  {' '}
                  · {currentDocument?.paymentExceptionPending
                    ? 'Payment under review in Salary payments'
                    : currentDocument?.paymentStatus === 'Paid' ? 'Paid' : 'Finalized, unpaid'}
                  {currentDocument?.recipientEmail
                    ? ` · Email: ${currentDocument.recipientEmail}`
                    : ' · Add an employee email address to send.'}
                </>
              )}
            </Typography>
          )}
          {employee && canReadDocument && currentDocument && (
            <EmployeeAccountEmailAction
              key={employee.id}
              employeeId={employee.id}
              disabled={sending.isLoading || !documentStatusKnown}
            />
          )}
          {(slips.isError || versions.isError || documentAccessDenied) && (
            <Alert
              severity="error"
              action={
                <Button
                  size="small"
                  onClick={() => {
                    if (selection) {
                      retrySelection.current = selection.key;
                      if (currentDocument && !slips.isUninitialized) slips.refetch();
                      versions.refetch();
                    }
                  }}
                >
                  Retry
                </Button>
              }
            >
              {documentAccessDenied
                ? 'You do not have access to this payslip.'
                : 'The payslip could not be loaded.'}
            </Alert>
          )}
          {actions.error && (
            <Alert
              severity="error"
              action={
                <Button
                  size="small"
                  onClick={() => {
                    retrySelection.current = selectionKey ?? null;
                    actions.retry();
                  }}
                >
                  Retry
                </Button>
              }
            >
              {actions.error}
            </Alert>
          )}
          {!selection && (
            <Typography variant="body2" color="text.secondary">
              Select a staff member and pay period.
            </Typography>
          )}
          {selection && documentStatusKnown && canReadDocument && !currentDocument && (
            <PayslipAvailabilityNotice
              key={selection.key}
              employeeId={selection.employeeId}
              monthYear={selection.monthYear}
              reload={() => versions.refetch()}
            />
          )}
          {selection &&
            (slips.isLoading ||
              versions.isLoading ||
              (versions.isFetching && (!displayedDocument || !canReadDocument)) ||
              actions.isLoading) && (
              <Box aria-busy="true" aria-label="Loading payslip">
                <Typography variant="body2" color="text.secondary">
                  Loading payslip preview...
                </Typography>
                <Skeleton variant="rounded" height={96} />
              </Box>
            )}
          {printError && (
            <Alert severity="error">
              The print window could not be opened. Retry printing or download the PDF.
            </Alert>
          )}
          {canReadDocument && actions.pdfUrl && (
            <PayslipPdfViewer
              url={actions.pdfUrl}
              title={
                displayedDocument
                  ? `Official payslip PDF, revision ${displayedDocument.revision}`
                  : 'Issued payslip PDF'
              }
              contentRef={printContentRef}
              onReady={setRenderedPdfUrl}
              viewportHeight="clamp(280px, 60dvh, 760px)"
              initialZoom="fit"
            />
          )}
          {canReadDocument && <PayslipHistory {...documents} />}
        </>
      )}
      {canReadDocument && action && (
        <PayslipDocumentActionDialog
          key={`${action.document.id}-${action.mode}`}
          document={action.document}
          mode={action.mode}
          disabledReason={documentActionDisabledReason(action.document.id)}
          onRetry={retryDocumentStatus}
          onClose={() => setAction(null)}
        />
      )}
      {canReadDocument && correctionDocument && (
        <PayslipCorrectionDialog
          key={correctionDocument.id}
          document={correctionDocument}
          disabledReason={documentActionDisabledReason(
            correctionDocument.id,
            canCorrect || canApplyCorrection
          )}
          onRetry={retryDocumentStatus}
          canEdit={canCorrect}
          canReview={canReviewCorrection}
          canApply={canApplyCorrection}
          onClose={() => setCorrectionDocument(null)}
        />
      )}
      <ConfirmDialog
        open={canReadDocument && !!currentDocument && resendConfirmation === currentDocument.id}
        title="Resend payslip?"
        icon={null}
        disableCancel={sending.isLoading}
        disableBackdropClick={sending.isLoading}
        onClose={() => {
          if (!sending.isLoading) setResendConfirmation(null);
        }}
        content={
          <Stack spacing={1}>
            <Typography variant="body2">
              {documentStatusKnown
                ? `Send revision ${currentDocument?.revision ?? ''} again to ${currentDocument?.recipientEmail ?? ''}? Confirm receipt first if an earlier send outcome is unknown.`
                : versions.isFetching
                  ? 'Refreshing payslip status.'
                  : 'Refresh the payslip before resending.'}
            </Typography>
            {retryDocumentStatus && (
              <Button size="small" onClick={retryDocumentStatus}>
                Retry
              </Button>
            )}
          </Stack>
        }
        action={
          <Button size="small" variant="contained" disabled={sendBlocked} onClick={handleSend}>
            Resend
          </Button>
        }
      />
    </Stack>
  );
}
