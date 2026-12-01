'use client';

import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type { ConcessionApprovalPreview } from 'src/redux/finance/ConcessionManagement/types';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatNumber } from 'src/utils/formate_number';
import { shikshaMitraToast } from 'src/components/toast';
import { useRef, useMemo, useState, useEffect } from 'react';
import { LoadingButton } from 'src/components/loading-button';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionCard } from 'src/components/form-section-card';
import { DetailField } from 'src/screens/finance/components/detail-view';
import { concessionBenefitBlockerMessage } from 'src/utils/concession-benefit-blocker';
import { Box, Alert, Stack, Button, Skeleton, TextField, Typography } from '@mui/material';
import {
  useApproveConcessionRequestMutation,
  useGetConcessionApprovalContextQuery,
  usePreviewConcessionApprovalMutation,
} from 'src/redux/finance/ConcessionManagement/concessionManagementApi';

import { concessionErrorMessage } from '../Concession/Components/concessionValueValidation';
import { concessionInstallmentLabel } from '../Concession/Components/concessionInstallmentLabel';

import type { IFeeHeadApprovalViewProps } from './type';

const money = (value: number) => formatNumber(value, 'INR');

type ApprovalReview = Pick<
  ConcessionApprovalPreview,
  | 'requestConcurrencyStamp'
  | 'previewFingerprint'
  | 'totalApprovedAmount'
  | 'refundRequestAmount'
  | 'autoCreateRefund'
> & { requestId: string };

const breakdownColumns: IColumn[] = (
  [
    {
      id: 'feeHeadName',
      label: 'Fee head',
      minWidth: 170,
      rowHeader: true,
      render: (value, row) => (
        <>
          <Typography variant="body2" fontWeight={row.groupRequestedAmount == null ? 400 : 600}>
            {value}
          </Typography>
          {row.groupRequestedAmount != null && (
            <Typography variant="caption" color="text.secondary">
              {money(row.groupRequestedAmount)} requested
            </Typography>
          )}
        </>
      ),
    },
    {
      id: 'monthLabel',
      label: 'Installment',
      minWidth: 110,
      render: (value, row) =>
        row.missingInstallment
          ? 'Unavailable'
          : concessionInstallmentLabel(
              value || row.installmentLabel || String(row.month),
              row.year
            ),
    },
    ...[
      { id: 'originalAmount', label: 'Original fee' },
      { id: 'paidAmount', label: 'Paid' },
      { id: 'outstandingAmount', label: 'Outstanding' },
      { id: 'suggestedConcessionAmount', label: 'Concession' },
    ].map(({ id, label }): IColumn => ({
      id,
      label,
      align: 'right',
      headerAlign: 'right',
      minWidth: 100,
      render: (value, row) => (row.missingInstallment ? '—' : money(value)),
    })),
  ] satisfies IColumn[]
).map((column) => ({
  ...column,
  isFilter: false,
  isSort: false,
  headerSx: { px: 1.25, py: 0.75 },
  cellSx: {
    px: 1.25,
    py: 0.75,
    fontVariantNumeric: 'tabular-nums',
    ...(column.id === 'suggestedConcessionAmount' && { fontWeight: 700 }),
  },
}));

export default function ReadOnlyConcessionApprovalView({
  selectedItem,
  onBack,
}: IFeeHeadApprovalViewProps) {
  const requestId = selectedItem.studentConcessionTypeRequestId || selectedItem.id || '';
  const {
    data: context,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetConcessionApprovalContextQuery(requestId, {
    skip: !requestId,
  });
  const [previewApproval] = usePreviewConcessionApprovalMutation();
  const [approve] = useApproveConcessionRequestMutation();
  const [review, setReview] = useState<ApprovalReview | null>(null);
  const [pendingAction, setPendingAction] = useState<'preview' | 'approval' | 'refresh' | null>(
    null
  );
  const [message, setMessage] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const actionInFlight = useRef(false);
  const commandKey = useRef('');
  const changed = (context?.feeHeadGroups ?? []).some((group) => group.hasChangedSinceSubmission);
  const benefitBlocker = context?.benefitBlocker;
  const isBusy = pendingAction !== null;
  const isLoadingContext = isLoading || (isFetching && !context);
  const reviewedImpact =
    review &&
    !changed &&
    !benefitBlocker &&
    !isError &&
    review.requestId === requestId &&
    review.requestConcurrencyStamp === context?.requestConcurrencyStamp &&
    review.previewFingerprint === context?.previewFingerprint
      ? review
      : null;
  const breakdownRows = useMemo(
    () =>
      (context?.feeHeadGroups ?? []).flatMap<IData>((group) => {
        const lines = group.dueFeeLines.filter((line) => line.suggestedConcessionAmount > 0);
        // Keep the saved group total visible when no installment is eligible.
        if (!lines.length)
          return [
            {
              id: `${group.feeHeadId}-unavailable`,
              feeHeadName: group.feeHeadName,
              groupRequestedAmount: group.requestedConcessionAmount,
              missingInstallment: true,
            },
          ];
        return lines.map((line, index) => ({
          ...line,
          id: `${group.feeHeadId}-${line.dueFeeId}`,
          feeHeadName: group.feeHeadName,
          groupRequestedAmount: index === 0 ? group.requestedConcessionAmount : null,
        }));
      }),
    [context]
  );
  useEffect(() => {
    if (benefitBlocker) setReview(null);
  }, [benefitBlocker]);

  const handleAction = async () => {
    if (!context || benefitBlocker || isError || changed || isFetching || actionInFlight.current)
      return;
    const { requestConcurrencyStamp, previewFingerprint } = context;
    actionInFlight.current = true;
    setPendingAction(reviewedImpact ? 'approval' : 'preview');
    setActionError(null);
    try {
      if (!reviewedImpact) {
        const { totalApprovedAmount, refundRequestAmount, autoCreateRefund } =
          await previewApproval({
            concessionRequestId: requestId,
            body: { requestConcurrencyStamp, previewFingerprint },
          }).unwrap();
        setReview({
          requestId,
          requestConcurrencyStamp,
          previewFingerprint,
          totalApprovedAmount,
          refundRequestAmount,
          autoCreateRefund,
        });
        return;
      }
      const result = await approve({
        studentConcessionTypeRequestId: requestId,
        body: {
          message: message.trim() || undefined,
          requestConcurrencyStamp,
          previewFingerprint,
          idempotencyKey: (commandKey.current ||= window.crypto.randomUUID()),
        },
      }).unwrap();
      const { refundRequests } = result;
      let successMessage = 'Concession approved successfully.';
      if (refundRequests.length > 0) {
        const refund = refundRequests.length === 1 ? 'refund is' : 'refunds are';
        successMessage = refundRequests.every((request) => request.status === 'Approved')
          ? `Concession approved. The linked ${refund} ready for payout.`
          : `Concession approved. The linked ${refund} available in Refunds.`;
      }
      shikshaMitraToast.success({ message: successMessage });
      onBack();
    } catch (error) {
      setReview(null);
      const detail = concessionErrorMessage(
        error,
        reviewedImpact
          ? 'Could not approve this concession. Review the impact again and retry.'
          : 'Could not check the financial impact. Try reviewing the impact again.'
      );
      setPendingAction('refresh');
      await refetch();
      setActionError(detail);
      shikshaMitraToast.error({ message: detail });
    } finally {
      actionInFlight.current = false;
      setPendingAction(null);
    }
  };

  return (
    <Box
      sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, minWidth: 0 }}
    >
      <Stack
        direction="row"
        alignItems="center"
        gap={1}
        sx={{
          flexShrink: 0,
          px: { xs: 1.5, sm: 2 },
          py: 1,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Button
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<Iconify icon={GlobalIcons.back} />}
          onClick={onBack}
          disabled={isBusy}
        >
          Back
        </Button>
        <Typography variant="h6" component="h2">
          Approve Concession
        </Typography>
      </Stack>
      <Box
        aria-busy={isLoadingContext || isBusy || undefined}
        sx={{
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          overflowY: 'auto',
          p: { xs: 1.5, sm: 2 },
          '& .MuiCard-root': { boxShadow: 'none' },
        }}
      >
        {isLoadingContext && (
          <Stack spacing={1.5} aria-label="Loading financial impact" aria-busy="true">
            <Skeleton variant="rounded" height={90} />
            <Skeleton variant="rounded" height={180} />
          </Stack>
        )}
        {isError && !isLoadingContext && (
          <Alert
            severity="error"
            action={
              <Button size="small" disabled={isBusy || isFetching} onClick={() => refetch()}>
                Retry
              </Button>
            }
          >
            Unable to load financial impact. Try again.
          </Alert>
        )}
        {context && (
          <Stack spacing={1.5}>
            <FormSectionCard
              title={selectedItem.concessionTypeName || 'Concession request'}
              titleTypographyProps={{ component: 'h3' }}
              icon="mdi:tag-outline"
              description={`${context.concessionPolicyName} · version ${context.concessionPolicyVersion}`}
              descriptionTooltip="The saved concession type, policy version and total requested amount."
              iconSize={16}
              iconContainerSize={28}
              contentSpacing={0.75}
              actionFullWidthOnMobile
              action={
                <DetailField
                  layout="inline"
                  label="Requested concession"
                  value={
                    <Box component="span" sx={{ fontSize: 'subtitle1.fontSize', fontWeight: 700 }}>
                      {money(context.totalRequestedConcessionAmount)}
                    </Box>
                  }
                />
              }
              sx={{
                '& .MuiTypography-root': { overflowWrap: 'anywhere' },
              }}
            />
            {changed && (
              <Alert severity="error">
                The live fee balance or policy calculation has changed since submission. Refresh or
                create a new request; approval cannot reduce the submitted amount.
              </Alert>
            )}
            {benefitBlocker && (
              <Alert severity="error">{concessionBenefitBlockerMessage(benefitBlocker)}</Alert>
            )}
            {actionError && <Alert severity="error">{actionError}</Alert>}
            <TextField
              size="small"
              fullWidth
              disabled={isBusy}
              label="Approval note"
              helperText="Optional"
              multiline
              minRows={1}
              maxRows={3}
              value={message}
              onChange={(event) => {
                setMessage(event.target.value);
                setReview(null);
              }}
            />
            <FormSectionCard
              title="Fee Breakdown"
              titleTypographyProps={{ component: 'h3' }}
              icon={GlobalIcons.notebook}
              descriptionTooltip="Saved installment amounts grouped by fee head. Review the original, paid, outstanding and concession amounts before approval."
              iconSize={16}
              iconContainerSize={28}
              contentSpacing={1}
              sx={{ minWidth: 0 }}
            >
              <CustomizableTable
                tableId={`concession-approval-breakdown-${requestId}`}
                tableTitle="Concession fee breakdown"
                variant="embedded"
                columns={breakdownColumns}
                data={breakdownRows}
                showToolbar={false}
                showColumns={false}
                showExport={false}
                showFullScreen={false}
                isSearch={false}
                isFilter={false}
                isPagination={false}
                isShowedDense={false}
                noDataText="No requested installments to review."
                wrapperProps={{ sx: { flex: '0 0 auto', minWidth: 0 } }}
                tableContainerProps={{ sx: { height: 'auto' } }}
              />
            </FormSectionCard>
          </Stack>
        )}
      </Box>
      {context && (
        <Stack
          component="footer"
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ sm: 'center' }}
          justifyContent="space-between"
          sx={{
            flexShrink: 0,
            px: { xs: 1.5, sm: 2 },
            py: 1.25,
            borderTop: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
          }}
        >
          <Box role="status" aria-atomic="true" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            {isBusy || isFetching ? (
              <Typography variant="body2" color="text.secondary" sx={{ mb: { xs: 1, sm: 0 } }}>
                {pendingAction === 'preview'
                  ? 'Checking financial impact…'
                  : pendingAction === 'approval'
                    ? 'Approving concession…'
                    : 'Refreshing fee balances…'}
              </Typography>
            ) : (
              reviewedImpact && (
                <Box sx={{ mb: { xs: 1, sm: 0 }, mr: { sm: 2 } }}>
                  <Stack
                    direction="row"
                    alignItems="baseline"
                    flexWrap="wrap"
                    useFlexGap
                    gap={0.75}
                  >
                    <Typography variant="body2" color="text.secondary">
                      Concession to approve
                    </Typography>
                    <Typography variant="subtitle1" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                      {money(reviewedImpact.totalApprovedAmount)}
                    </Typography>
                  </Stack>
                  {reviewedImpact.refundRequestAmount > 0 && (
                    <Typography variant="caption" component="div" color="text.secondary">
                      {reviewedImpact.autoCreateRefund
                        ? `${money(reviewedImpact.refundRequestAmount)} in linked refunds will be created on approval.`
                        : `${money(reviewedImpact.refundRequestAmount)} refund. After approval, create its linked refund requests manually.`}
                    </Typography>
                  )}
                </Box>
              )
            )}
          </Box>
          <LoadingButton
            startIcon={
              <Iconify
                icon={
                  reviewedImpact ? 'mdi:check-circle-outline' : 'mdi:clipboard-text-search-outline'
                }
              />
            }
            variant="contained"
            size="small"
            disabled={changed || isLoading || isFetching || isError || Boolean(benefitBlocker)}
            loading={isBusy}
            loadingPosition="start"
            sx={{ flexShrink: 0 }}
            onClick={handleAction}
          >
            {reviewedImpact ? 'Confirm approval' : 'Review impact'}
          </LoadingButton>
        </Stack>
      )}
    </Box>
  );
}
