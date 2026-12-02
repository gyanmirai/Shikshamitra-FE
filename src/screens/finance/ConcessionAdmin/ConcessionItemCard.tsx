'use client';

import type { RootState } from 'src/redux/store';
import type { ThreeDotsDirectAction } from 'src/components/three-dots-actions/types';

import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { fDate } from 'src/utils/format-time';
import { Iconify } from 'src/components/iconify';
import { formatNumber } from 'src/utils/formate_number';
import { hasGrantedPermission } from 'src/utils/permissions';
import { financePermissions } from 'src/constants/finance-menu';
import ThreeDotsActions from 'src/components/three-dots-actions';
import { FormSectionHeader } from 'src/components/form-section-card';
import { DetailGrid, DetailField } from 'src/screens/finance/components/detail-view';
import { isFinanceAdministratorSession } from 'src/utils/finance-admin-auto-approval';
import DocumentPreviewDialog from 'src/components/preview-document/DocumentPreviewDialog';
import { Box, Card, Stack, Button, Tooltip, Typography, IconButton } from '@mui/material';
import { feeReviewActionStyles } from 'src/screens/finance/components/feeReviewActionStyles';
import { ConcessionStatusType, ConcessionStatusTypeColors } from 'src/enums/concession-status-type';

import { concessionAmountFields } from './concessionAmountFields';
import { canDecideConcession } from '../Concession/concessionDecisionEligibility';
import { concessionStatusTab } from '../Concession/Components/concessionTablePresentation';

import type { IConcessionRequestItem } from './type';

interface IConcessionCardProps {
  item: IConcessionRequestItem;
  onEdit: (item: IConcessionRequestItem) => void;
  onViewDetails?: (item: IConcessionRequestItem) => void;
  onApprove: (item: IConcessionRequestItem) => void;
  approvalChecking?: boolean;
  onReject: (item: IConcessionRequestItem) => void;
  onOpenDocs: (item: IConcessionRequestItem) => void;
  onDelete: (item: IConcessionRequestItem) => void;
}

const ConcessionItemCard: React.FC<IConcessionCardProps> = ({
  item,
  onEdit,
  onViewDetails,
  onApprove,
  approvalChecking = false,
  onReject,
  onOpenDocs,
  onDelete,
}) => {
  const [previewDoc, setPreviewDoc] = useState<{ url: string; name: string } | null>(null);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const currentUserId = currentUser?.sub as string | undefined;
  const isAdministrator = isFinanceAdministratorSession({ profile: currentUser });
  const actions = financePermissions.fees.concessionActions;
  const canApprove = hasGrantedPermission(permissions, actions.approve);
  const canReject = hasGrantedPermission(permissions, actions.reject);
  const canEdit = hasGrantedPermission(permissions, actions.edit);
  const canView = hasGrantedPermission(permissions, actions.view);
  const canDelete = hasGrantedPermission(permissions, actions.delete);
  const canViewDocuments = hasGrantedPermission(permissions, actions.viewDocument);
  const canUploadDocuments = hasGrantedPermission(permissions, actions.uploadDocument);
  const serverAllows = (action: string) =>
    item.availableActions?.includes(action) ?? (action !== 'approve' && action !== 'reject');
  const wasApproved = concessionStatusTab(item.status) === 'approved';
  const isDraft = item.status === ConcessionStatusType.Draft;
  const isPending = isDraft || item.status === ConcessionStatusType.Pending;
  const decisionAllowed = canDecideConcession(
    currentUserId,
    item.requesterId,
    item.submittedById,
    isAdministrator
  );
  const decisionBlockReason =
    !currentUserId || !item.requesterId
      ? 'Decision identity is unavailable'
      : 'You cannot approve or reject your own request';
  const statusLabel = isPending
    ? 'Pending'
    : (ConcessionStatusType[item.status] as keyof typeof ConcessionStatusType);
  const status = isPending ? ConcessionStatusType.Pending : (item.status as ConcessionStatusType);

  // Use requiredDocuments if available, otherwise fall back to submittedDocuments
  const requiredDocs = item.requiredDocuments || [];
  const uploadedDocs = requiredDocs.filter((document) => document.isUploaded);
  const mandatoryDocs = requiredDocs.filter((document) => document.isRequired ?? true);
  const allMandatoryDocsUploaded = mandatoryDocs.every((document) => document.isUploaded);
  const pendingCount = mandatoryDocs.filter((document) => !document.isUploaded).length;

  // For cards with no requiredDocuments, fall back to checking submittedDocuments
  const hasRequiredDocs = requiredDocs.length > 0;
  const displayDocs = hasRequiredDocs ? uploadedDocs : item.submittedDocuments || [];

  // Approve should be disabled if any required document is not uploaded
  const hasRequestedAmount = (item.totalRequestedAmount ?? item.totalAmount) > 0;
  const approveDisabled =
    approvalChecking ||
    !serverAllows('approve') ||
    !allMandatoryDocsUploaded ||
    !decisionAllowed ||
    !hasRequestedAmount;
  const decisionUnavailableReason = !decisionAllowed
    ? decisionBlockReason
    : 'This decision is unavailable for this request. Refresh to check its current state.';

  const restriction =
    isPending &&
    ((canApprove && (!decisionAllowed || !serverAllows('approve'))) ||
      (canReject && (!decisionAllowed || !serverAllows('reject'))))
      ? decisionUnavailableReason
      : '';
  const cardActions: ThreeDotsDirectAction[] = [];
  if (canEdit && isPending && (item.availableActions?.includes('edit') ?? isDraft))
    cardActions.push({
      id: 'edit',
      label: 'Edit concession request',
      icon: GlobalIcons.edit,
      onClick: () => onEdit(item),
    });
  if (canApprove && isPending)
    cardActions.push({
      id: 'approve',
      label: 'Approve',
      ...feeReviewActionStyles.approve,
      disabled: approveDisabled,
      tooltip:
        !decisionAllowed || !serverAllows('approve')
          ? decisionUnavailableReason
          : !allMandatoryDocsUploaded
            ? 'Upload all mandatory documents before approval.'
            : !hasRequestedAmount
              ? 'A positive requested concession amount is required before approval.'
              : 'Approve',
      onClick: () => onApprove(item),
    });
  if (canReject && isPending)
    cardActions.push({
      id: 'reject',
      label: 'Reject',
      ...feeReviewActionStyles.reject,
      disabled: !decisionAllowed || !serverAllows('reject'),
      tooltip: !decisionAllowed || !serverAllows('reject') ? decisionUnavailableReason : 'Reject',
      onClick: () => onReject(item),
    });
  if (canDelete && serverAllows('delete'))
    cardActions.push({
      id: 'delete',
      label: 'Delete concession request',
      icon: GlobalIcons.delete,
      disabled: !isDraft,
      onClick: () => onDelete(item),
    });
  const canManageDocuments = canUploadDocuments && isDraft && serverAllows('upload-document');
  const canOpenDocuments =
    (hasRequiredDocs || displayDocs.length > 0) && (canViewDocuments || canManageDocuments);
  const visibleDocs = canOpenDocuments ? displayDocs.slice(0, 3) : displayDocs;
  const refundCount = item.refundRequests?.length ?? 0;
  const paidConcessionAmount = item.paidConcessionAmount ?? 0;

  const documents = (
    <Stack spacing={1}>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        useFlexGap
        flexWrap="wrap"
        gap={1}
      >
        <Stack direction="row" alignItems="center" spacing={1}>
          <Typography variant="subtitle2" component="h3">
            Supporting Documents
          </Typography>
          <Label>
            {hasRequiredDocs ? `${uploadedDocs.length}/${requiredDocs.length}` : displayDocs.length}
          </Label>
        </Stack>
        {canOpenDocuments && (
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.doc} width={16} />}
            onClick={() => onOpenDocs(item)}
          >
            {canManageDocuments ? 'Manage documents' : 'All documents'}
          </Button>
        )}
      </Stack>
      {visibleDocs.length > 0 ? (
        <Stack
          component="ul"
          aria-label="Uploaded supporting documents"
          spacing={0.5}
          sx={{ m: 0, p: 0, listStyle: 'none' }}
        >
          {visibleDocs.map(({ documentId, documentName, url }) => (
            <Stack
              component="li"
              key={documentId}
              direction="row"
              alignItems="center"
              gap={1}
              sx={{ minWidth: 0, minHeight: 32 }}
            >
              <Iconify
                icon={GlobalIcons.doc}
                width={16}
                sx={{ color: 'text.secondary', flexShrink: 0 }}
              />
              <Typography variant="body2" sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                {documentName}
              </Typography>
              {canViewDocuments && url && (
                <Tooltip title={`View ${documentName}`}>
                  <IconButton
                    size="small"
                    aria-label={`View ${documentName}`}
                    sx={{
                      width: 32,
                      height: 32,
                      flexShrink: 0,
                      color: 'text.secondary',
                      '@media (pointer: coarse)': { width: 44, height: 44 },
                    }}
                    onClick={() => setPreviewDoc({ url, name: documentName })}
                  >
                    <Iconify icon={GlobalIcons.eye} width={18} />
                  </IconButton>
                </Tooltip>
              )}
            </Stack>
          ))}
        </Stack>
      ) : (
        <Typography variant="body2" color="text.secondary">
          {hasRequiredDocs ? 'No documents uploaded yet.' : 'No documents required.'}
        </Typography>
      )}
      {pendingCount > 0 && (
        <Typography variant="caption" color="text.secondary">
          {pendingCount} mandatory document{pendingCount === 1 ? '' : 's'} pending.
        </Typography>
      )}
    </Stack>
  );

  return (
    <Card
      component="article"
      variant="outlined"
      aria-label={`${item.concessionTypeName} request`}
      sx={{
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        borderRadius: 2,
        boxShadow: 'none',
        overflow: 'hidden',
        containerType: 'inline-size',
      }}
    >
      <Box
        component="header"
        sx={{
          px: { xs: 1.5, sm: 2 },
          py: 1.5,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <FormSectionHeader
          title={item.concessionTypeName}
          titleTypographyProps={{
            component: 'h2',
            sx: { overflowWrap: 'anywhere' },
          }}
          descriptionTooltip="Saved concession request and supporting documents. Available actions follow the request state and your permissions."
          action={
            <Label color={ConcessionStatusTypeColors[status] ?? 'default'}>{statusLabel}</Label>
          }
        />
      </Box>
      <Stack spacing={2} sx={{ p: { xs: 1.5, sm: 2 } }}>
        <Box
          component="section"
          aria-label="Request summary"
          sx={{ p: 1.5, borderRadius: 1, bgcolor: 'background.neutral' }}
        >
          <DetailGrid desktopColumns={2} desktopMinWidth={280}>
            {concessionAmountFields(item).map(({ label, amount }) => (
              <DetailField key={label} label={label} value={formatNumber(amount, 'INR')} />
            ))}
            <DetailField label="Request date" value={fDate(item.createdAt)} />
            {paidConcessionAmount > 0 && (
              <>
                <DetailField
                  label="Paid concession"
                  value={formatNumber(paidConcessionAmount, 'INR')}
                />
                <DetailField
                  label="Refund request creation"
                  value={item.autoCreateRefund ? 'Automatic' : 'Manual'}
                />
              </>
            )}
            {refundCount > 0 && <DetailField label="Linked refund requests" value={refundCount} />}
          </DetailGrid>
        </Box>
        <Box component="section" aria-label="Supporting documents">
          {documents}
        </Box>
        {!wasApproved && item.message && <DetailField label="Remark" value={item.message} />}
        {restriction && (
          <Typography role="status" variant="caption" color="text.secondary">
            {restriction}
          </Typography>
        )}
      </Stack>
      {(cardActions.length > 0 || (canView && onViewDetails)) && (
        <Box
          component="footer"
          sx={{
            px: { xs: 1.5, sm: 2 },
            py: 1,
            borderTop: 1,
            borderColor: 'divider',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
            flexWrap: 'wrap',
          }}
        >
          {canView && onViewDetails && (
            <Button
              type="button"
              size="small"
              color="inherit"
              variant="outlined"
              aria-label="View request details"
              startIcon={<Iconify icon={GlobalIcons.eye} />}
              onClick={() => onViewDetails(item)}
            >
              View details
            </Button>
          )}
          <ThreeDotsActions
            showThreeDots={false}
            directActions={cardActions}
            sx={{
              justifyContent: 'flex-end',
              ml: 'auto',
              flexWrap: 'wrap',
              '& .MuiIconButton-root': {
                width: 32,
                height: 32,
                '@media (pointer: coarse)': { width: 44, height: 44 },
              },
            }}
          />
        </Box>
      )}
      <DocumentPreviewDialog
        open={!!previewDoc}
        onClose={() => setPreviewDoc(null)}
        url={previewDoc?.url || ''}
        documentName={previewDoc?.name}
        directUrl
      />
    </Card>
  );
};

export default ConcessionItemCard;
