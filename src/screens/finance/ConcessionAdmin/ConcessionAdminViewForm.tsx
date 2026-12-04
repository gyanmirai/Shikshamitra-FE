'use client';

import type { RootState } from 'src/redux/store';
import type { ConcessionApprovalPreview } from 'src/redux/finance/ConcessionManagement/types';

import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { varAlpha } from 'src/theme/styles';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { Scrollbar } from 'src/components/scrollbar';
import { shikshaMitraToast } from 'src/components/toast';
import { CheckCircle } from '@mui/icons-material';
import CancelButton from 'src/components/cancel-button';
import CustomTooltip from 'src/components/custom-tooltip';
import { EmptyContent } from 'src/components/empty-content';
import React, { useId, useRef, useState, useEffect } from 'react';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { financePermissions } from 'src/constants/finance-menu';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { ConcessionStatusType } from 'src/enums/concession-status-type';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { isFinanceAdministratorSession } from 'src/utils/finance-admin-auto-approval';
import DocumentPreviewDialog from 'src/components/preview-document/DocumentPreviewDialog';
import FinanceListActionRow from 'src/screens/finance/components/FinanceListActionRow';
import { useConcessionApprovalPreflight } from 'src/screens/finance/hooks/useConcessionApprovalPreflight';
import {
  Box,
  Tab,
  Tabs,
  Card,
  Alert,
  Stack,
  Paper,
  Button,
  Skeleton,
  Typography,
  IconButton,
  DialogActions,
  FormHelperText,
  CircularProgress,
} from '@mui/material';
import {
  useGetStudentConcessionDetailsQuery,
  useUploadConcessionDocumentsMutation,
  useDeleteConcessionApplicationMutation,
  useUploadConcessionDocumentFileMutation,
} from 'src/redux/finance/ConcessionManagement/concessionManagementApi';

import ConcessionItemCard from './ConcessionItemCard';
import ConcessionRequestDetails from './ConcessionRequestDetails';
import StudentInformationAccordion from './StucentConcessionCard';
import ReasonApprovalForm from '../Concession/Components/ConcessionRequestApprove';
import ConcessionApprovalDialog from '../Concession/Components/ConcessionApprovalDialog';
import ConcessionDialogStudentDetails from '../Concession/Components/ConcessionDialogStudentDetails';
import { concessionStatusTab } from '../Concession/Components/concessionTablePresentation';
import { canDecideConcession } from '../Concession/concessionDecisionEligibility';
import {
  getFileAccept,
  getDocumentConstraintText,
  validateConcessionDocumentFile,
} from '../Concession/Components/concessionDocumentUpload';

import type {
  IRequiredDocument,
  IConcessionRequestItem,
  IViewConcessionRequestProps,
} from './type';

// ─── Stat Card ─────────────────────────────────────────────────────────────────

interface IStatCardProps {
  label: string;
  value: number;
  color?: 'default' | 'warning' | 'success' | 'error';
}

const StatCard: React.FC<IStatCardProps> = ({ label, value, color = 'default' }) => {
  const colorMap = {
    default: 'text.primary',
    warning: 'warning.main',
    success: 'success.main',
    error: 'error.main',
  };

  return (
    <Paper
      variant="outlined"
      sx={{
        flex: 1,
        minWidth: 120,
        p: 1.5,
        borderRadius: 2,
        transition: 'box-shadow 0.2s ease',
        '&:hover': { boxShadow: 4 },
      }}
    >
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h4" sx={{ mt: 0.5, color: colorMap[color], fontWeight: 700 }}>
        {value}
      </Typography>
    </Paper>
  );
};

// ─── Admin Document Dialog ────────────────────────────────────────────────────
// Shows ALL required documents with upload option for pending ones and preview for uploaded ones

interface IAdminDocumentDialogProps {
  open: boolean;
  onClose: () => void;
  item: IConcessionRequestItem;
  student: IViewConcessionRequestProps['student'];
  /** Used as {id} in PUT /concession-request/{id}/documents */
  studentConcessionTypeRequestId: string;
  onRefresh?: () => void;
  canUpload: boolean;
  canView: boolean;
}

const AdminDocumentDialog: React.FC<IAdminDocumentDialogProps> = ({
  open,
  onClose,
  item,
  student,
  studentConcessionTypeRequestId,
  onRefresh,
  canUpload,
  canView,
}) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [uploadingDocId, setUploadingDocId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ url: string; name: string } | null>(null);

  const originalDocs = React.useMemo<IRequiredDocument[]>(
    () =>
      item.requiredDocuments?.length
        ? item.requiredDocuments
        : (item.submittedDocuments || []).map((document) => ({
            documentId: document.documentId,
            documentName: document.documentName,
            url: document.url,
            isUploaded: Boolean(document.url),
            isRequired: false,
            maxFileSizeBytes: 0,
            acceptedFormats: [],
          })),
    [item.requiredDocuments, item.submittedDocuments]
  );
  const [localDocs, setLocalDocs] = useState<IRequiredDocument[]>([]);
  const commandKey = useRef('');

  React.useEffect(() => {
    if (open) {
      setLocalDocs(originalDocs);
    }
  }, [open, originalDocs]);

  const [uploadFile, { isLoading: isUploading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUploadConcessionDocumentFileMutation,
  });

  const [saveDocuments, { isLoading: isSaving }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUploadConcessionDocumentsMutation,
  });

  // true when file upload is in progress (save only happens on Submit)
  const isBusy = isUploading || isSaving;
  // track if any local doc was modified vs original (enables Submit)
  const hasChanges = JSON.stringify(localDocs) !== JSON.stringify(originalDocs);

  const handleUploadClick = (docId: string) => {
    setUploadingDocId(docId);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !uploadingDocId) return;

    const requirement = localDocs.find((document) => document.documentId === uploadingDocId);
    const validationError = validateConcessionDocumentFile(file, requirement);
    if (validationError) {
      shikshaMitraToast.error({ message: validationError });
      setUploadingDocId(null);
      return;
    }

    try {
      const response = await uploadFile({
        concessionTypeId: item.concessionTypeId,
        documentId: uploadingDocId,
        file,
      }).unwrap();
      const uploadedUrl = response?.data?.url || response?.url;

      // Only update local state — user must click Submit to persist
      setLocalDocs((prev) =>
        prev.map((d) =>
          d.documentId === uploadingDocId ? { ...d, url: uploadedUrl, isUploaded: true } : d
        )
      );

      shikshaMitraToast.success({ message: 'File selected. Click Submit to save.' });
    } catch (error) {
      console.error('Upload failed:', error);
      shikshaMitraToast.error({ message: 'Upload failed' });
    } finally {
      setUploadingDocId(null);
    }
  };

  const handleSubmit = async () => {
    try {
      const payloadDocs = localDocs
        .filter((document) => document.isUploaded && document.url)
        .map((document) => ({
          documentId: document.documentId,
          url: document.url,
          status: 1,
        }));

      await saveDocuments({
        concessionRequestId: studentConcessionTypeRequestId,
        documents: payloadDocs,
        concurrencyStamp: item.concurrencyStamp,
        idempotencyKey: (commandKey.current ||= window.crypto.randomUUID()),
      }).unwrap();

      shikshaMitraToast.success({ message: 'Documents saved successfully' });
      if (onRefresh) onRefresh();
      onClose();
    } catch (error) {
      console.error('Save failed:', error);
      shikshaMitraToast.error({ message: 'Failed to save documents' });
    }
  };

  const mandatoryDocuments = localDocs.filter((document) => document.isRequired ?? true);
  const allMandatoryUploaded = mandatoryDocuments.every((document) => document.isUploaded);
  const documentHelperId = React.useId();

  return (
    <>
      <CustomDialog
        open={open}
        handleClose={onClose}
        title="Supporting Documents"
        titleInfo={`Review the supporting documents for ${item.concessionTypeName}.`}
        hasForm={false}
        disableClose={isBusy}
        maxWidth="sm"
      >
        <input
          type="file"
          ref={fileInputRef}
          style={{ display: 'none' }}
          onChange={handleFileChange}
          accept={getFileAccept(
            localDocs.find((document) => document.documentId === uploadingDocId)
          )}
        />
        <DialogScrollContent>
          {student && (
            <Box sx={{ mb: 2 }}>
              <ConcessionDialogStudentDetails student={student} />
            </Box>
          )}
          <Stack spacing={1}>
            {localDocs.length === 0 && (
              <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 2 }}>
                No documents required for this concession.
              </Typography>
            )}
            {localDocs.map((doc) => (
              <Box
                key={doc.documentId}
                sx={{
                  p: 1.5,
                  borderRadius: 1.5,
                  border: '1px solid',
                  borderColor: doc.isUploaded ? 'success.light' : 'divider',
                  bgcolor: (theme) =>
                    doc.isUploaded
                      ? varAlpha(theme.palette.success.mainChannel, 0.06)
                      : varAlpha(theme.palette.grey['500Channel'], 0.04),
                }}
              >
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  useFlexGap
                  flexWrap="wrap"
                  gap={1}
                >
                  <Box sx={{ minWidth: 0, flex: '1 1 160px', overflowWrap: 'anywhere' }}>
                    <Typography variant="subtitle2" fontWeight={700}>
                      {doc.documentName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {getDocumentConstraintText(doc)}
                    </Typography>
                    {doc.isUploaded ? (
                      <Box display="flex" alignItems="center" gap={1} mt={0.5}>
                        <CheckCircle sx={{ fontSize: 14, color: 'success.main' }} />
                        <Typography variant="caption" color="success.main" fontWeight={600}>
                          Uploaded
                        </Typography>
                      </Box>
                    ) : (
                      <Typography variant="caption" color="warning.main" fontWeight={500}>
                        Pending upload
                      </Typography>
                    )}
                  </Box>
                  <Box display="flex" gap={1} alignItems="center" sx={{ ml: 'auto' }}>
                    {doc.isUploaded &&
                      doc.url &&
                      (canView ||
                        (canUpload &&
                          doc.url !==
                            originalDocs.find((original) => original.documentId === doc.documentId)
                              ?.url)) && (
                        <CustomTooltip title={`View ${doc.documentName}`}>
                          <span>
                            <IconButton
                              size="small"
                              aria-label={`View ${doc.documentName}`}
                              disabled={isBusy}
                              sx={{ '@media (pointer: coarse)': { width: 44, height: 44 } }}
                              onClick={() =>
                                setPreviewDoc({ url: doc.url!, name: doc.documentName })
                              }
                            >
                              <Iconify icon={GlobalIcons.eye} />
                            </IconButton>
                          </span>
                        </CustomTooltip>
                      )}
                    {canUpload && (
                      <LoadingButton
                        size="small"
                        variant="outlined"
                        color={doc.isUploaded ? 'inherit' : 'primary'}
                        // show spinner on THIS doc's button while uploading it;
                        // show generic disabled state while saving or uploading another doc
                        loading={
                          (isUploading && uploadingDocId === doc.documentId) ||
                          (isSaving && uploadingDocId === doc.documentId)
                        }
                        disabled={isBusy && uploadingDocId !== doc.documentId}
                        onClick={() => handleUploadClick(doc.documentId)}
                        aria-describedby={
                          (doc.isRequired ?? true) && !doc.isUploaded
                            ? `${documentHelperId}-${doc.documentId}-error`
                            : undefined
                        }
                        startIcon={<Iconify icon="eva:cloud-upload-outline" />}
                      >
                        {doc.isUploaded ? 'Replace' : 'Upload'}
                      </LoadingButton>
                    )}
                  </Box>
                </Stack>
                {(doc.isRequired ?? true) && !doc.isUploaded && (
                  <FormHelperText
                    error
                    id={`${documentHelperId}-${doc.documentId}-error`}
                    sx={{ mx: 0 }}
                  >
                    {doc.documentName} is required.{' '}
                    {canUpload ? 'Upload this document before approval.' : ''}
                  </FormHelperText>
                )}
              </Box>
            ))}
          </Stack>
        </DialogScrollContent>
        <DialogActions sx={{ p: 2, borderTop: '1px solid', borderColor: 'divider' }}>
          {isBusy && (
            <Box display="flex" alignItems="center" gap={1} mr="auto">
              <CircularProgress size={14} />
              <Typography variant="caption" color="text.secondary">
                {isSaving ? 'Saving…' : 'Uploading…'}
              </Typography>
            </Box>
          )}
          <Button
            variant="outlined"
            size="small"
            disabled={isBusy}
            onClick={onClose}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
          >
            Close
          </Button>
          {canUpload && (
            <LoadingButton
              variant="contained"
              size="small"
              color="primary"
              loading={isSaving}
              disabled={isUploading || !hasChanges}
              onClick={handleSubmit}
              startIcon={<Iconify icon={GlobalIcons.submit} />}
            >
              Submit
            </LoadingButton>
          )}
        </DialogActions>
      </CustomDialog>

      <DocumentPreviewDialog
        open={!!previewDoc}
        onClose={() => setPreviewDoc(null)}
        url={previewDoc?.url || ''}
        documentName={previewDoc?.name}
        directUrl
      />
    </>
  );
};

const STATUS_TABS = [
  { value: 'pending', label: 'Pending', color: 'warning' },
  { value: 'approved', label: 'Approved', color: 'success' },
  { value: 'rejected', label: 'Rejected', color: 'error' },
] as const;

const requestGridSx = {
  display: 'grid',
  gap: 1,
  alignItems: 'start',
  gridTemplateColumns: 'minmax(0, 1fr)',
  '@container (min-width: 600px)': {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },
  '@container (min-width: 900px)': {
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  },
};

// ─── Main Component ────────────────────────────────────────────────────────────

const ViewConcessionRequest: React.FC<IViewConcessionRequestProps> = ({
  student,
  renderHeader,
  onEdit,
  onClose,
}) => {
  const statusId = useId();
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const currentUserId = currentUser?.sub as string | undefined;
  const isAdministrator = isFinanceAdministratorSession({ profile: currentUser });
  const canUploadDocuments = hasGrantedPermission(
    permissions,
    financePermissions.fees.concessionActions.uploadDocument
  );
  const canViewDocuments = hasGrantedPermission(
    permissions,
    financePermissions.fees.concessionActions.viewDocument
  );
  const [activeTab, setActiveTab] = useState<(typeof STATUS_TABS)[number]['value']>('pending');
  const { prepareApproval, isCheckingApproval } = useConcessionApprovalPreflight();
  const docDialog = useBoolean();
  const deleteDialog = useBoolean();
  const rejectDialog = useBoolean();
  const [selectedItem, setSelectedItem] = useState<IConcessionRequestItem | null>(null);
  const detailScopeKey = [student?.studentId || '', currentYear?.id || ''].join(':');
  const [detailSelection, setDetailSelection] = useState<{
    item: IConcessionRequestItem;
    scopeKey: string;
  } | null>(null);
  const detailItem = detailSelection?.scopeKey === detailScopeKey ? detailSelection.item : null;
  useEffect(() => {
    setDetailSelection((previous) => (previous?.scopeKey === detailScopeKey ? previous : null));
  }, [detailScopeKey]);
  const deleteCommandKey = useRef('');
  const [approvalRequest, setApprovalRequest] = useState<{
    item: IConcessionRequestItem;
    preview: ConcessionApprovalPreview;
    requestId: string;
    scopeKey: string;
  } | null>(null);

  const [deleteConcessionApplication, { isLoading: isDeleteLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteConcessionApplicationMutation,
  });
  const hasScope = Boolean(student?.studentId && currentYear?.id);
  const {
    currentData: data,
    isFetching,
    isError,
    refetch,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetStudentConcessionDetailsQuery,
    params: { studentId: student?.studentId, academicYearId: currentYear?.id },
    options: { skip: !hasScope },
    popupConfig: { error: false },
  });
  const isLoading = hasScope && isFetching && !data;
  const hasResults = hasScope && Boolean(data) && (!isError || isFetching);

  const allItems: IConcessionRequestItem[] = (data?.items || []).map((item: any) => ({
    ...item,
    id: item.id || item.concessionRequestId,
    studentConcessionTypeRequestId:
      item.studentConcessionTypeRequestId || item.concessionRequestId || item.id,
  }));

  const statusGroups = STATUS_TABS.map((tab) => ({
    ...tab,
    items: allItems.filter((item) => concessionStatusTab(item.status) === tab.value),
  }));
  const activeItems = statusGroups.find((tab) => tab.value === activeTab)?.items ?? [];
  const firstPopulatedTab = statusGroups.find((tab) => tab.items.length > 0);
  const isPartialHistory = hasResults && data.totalCount > allItems.length;

  const handleApproveClick = async (item: IConcessionRequestItem) => {
    if (
      !item.availableActions?.includes('approve') ||
      !canDecideConcession(currentUserId, item.requesterId, item.submittedById, isAdministrator)
    )
      return;
    const requestId = item.studentConcessionTypeRequestId || item.id || '';
    const preview = await prepareApproval(requestId);
    if (preview) setApprovalRequest({ item, preview, requestId, scopeKey: detailScopeKey });
  };

  const handleRejectClick = (item: IConcessionRequestItem) => {
    if (
      !item.availableActions?.includes('reject') ||
      !canDecideConcession(currentUserId, item.requesterId, item.submittedById, isAdministrator)
    )
      return;
    setSelectedItem(item);
    rejectDialog.onTrue();
  };

  const handleOpenDocs = (item: IConcessionRequestItem) => {
    setSelectedItem(item);
    docDialog.onTrue();
  };

  const handleDelete = (item: IConcessionRequestItem) => {
    setSelectedItem(item);
    deleteCommandKey.current = window.crypto.randomUUID();
    deleteDialog.onTrue();
  };

  const renderView = (content: React.ReactNode) => (
    <>
      {renderHeader?.()}
      <Card
        sx={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minHeight: 0,
          border: 1,
          borderColor: 'divider',
          boxShadow: 'none',
        }}
      >
        {content}
      </Card>
    </>
  );

  return renderView(
    <>
      <Scrollbar sx={{ flex: 1 }}>
        <Stack spacing={1.5} aria-busy={isFetching} sx={{ p: { xs: 1.5, sm: 2 } }}>
          {(isLoading || hasResults) && (
            <StudentInformationAccordion
              student={data?.studentDetails ?? null}
              loading={isLoading}
            />
          )}

          {isPartialHistory && (
            <Alert
              severity="info"
              action={
                <Button size="small" color="inherit" onClick={onClose}>
                  Open concessions worklist
                </Button>
              }
              sx={{ flexWrap: 'wrap', '& .MuiAlert-action': { my: 0, py: 0 } }}
            >
              Showing the latest {allItems.length} of {data.totalCount} requests. Status counts
              reflect these requests.
            </Alert>
          )}

          <FinanceListActionRow>
            <Tabs
              value={activeTab}
              aria-label="Concession request statuses"
              variant="scrollable"
              scrollButtons="auto"
              allowScrollButtonsMobile
              onChange={(_event, value) => setActiveTab(value)}
              sx={{ px: 1, '& .MuiTabs-list': { gap: 2 } }}
            >
              {statusGroups.map(({ value, label, items, color }) => (
                <Tab
                  key={value}
                  id={`${statusId}-${value}-tab`}
                  aria-controls={`${statusId}-${value}-panel`}
                  value={value}
                  label={
                    <Stack component="span" direction="row" spacing={1} alignItems="center">
                      <span>{label}</span>
                      {isFetching ? (
                        <Skeleton variant="rounded" width={24} height={24} aria-hidden />
                      ) : (
                        <Label color={color} aria-hidden={!hasResults}>
                          {hasResults ? items.length : '–'}
                        </Label>
                      )}
                    </Stack>
                  }
                />
              ))}
            </Tabs>
          </FinanceListActionRow>

          {statusGroups.map(({ value, label }) => (
            <Box
              key={value}
              role="tabpanel"
              id={`${statusId}-${value}-panel`}
              aria-labelledby={`${statusId}-${value}-tab`}
              aria-busy={value === activeTab && isFetching}
              hidden={value !== activeTab}
              tabIndex={value === activeTab ? 0 : undefined}
              sx={{ minWidth: 0, containerType: 'inline-size' }}
            >
              {value === activeTab && (
                <>
                  {!hasScope ? (
                    <Alert severity="info">
                      Select a student and academic year to view concessions.
                    </Alert>
                  ) : isLoading ? (
                    <Box role="group" aria-label="Loading concession requests" sx={requestGridSx}>
                      {[0, 1, 2].map((placeholder) => (
                        <Card
                          key={placeholder}
                          variant="outlined"
                          aria-hidden
                          sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2, boxShadow: 'none' }}
                        >
                          <Stack spacing={1.5}>
                            <Stack direction="row" justifyContent="space-between" gap={1}>
                              <Skeleton variant="text" width="52%" height={28} />
                              <Skeleton variant="rounded" width={52} height={24} />
                            </Stack>
                            <Skeleton variant="rounded" height={56} />
                            <Skeleton variant="text" width="65%" />
                            <Skeleton variant="text" width="40%" />
                            <Skeleton variant="rounded" width={96} height={30} />
                          </Stack>
                        </Card>
                      ))}
                    </Box>
                  ) : !hasResults ? (
                    <Alert
                      severity="error"
                      action={
                        <Button
                          size="small"
                          color="inherit"
                          startIcon={<Iconify icon={GlobalIcons.refresh} />}
                          onClick={() => refetch()}
                        >
                          Retry
                        </Button>
                      }
                    >
                      Unable to load this student’s concessions.
                    </Alert>
                  ) : activeItems.length === 0 ? (
                    <EmptyContent
                      title={
                        allItems.length > 0 || isPartialHistory
                          ? `No ${label.toLowerCase()} requests${isPartialHistory ? ' on this page' : ''}`
                          : 'No concession requests'
                      }
                      description={
                        isPartialHistory
                          ? 'Open the concessions worklist to search the full history.'
                          : allItems.length > 0
                            ? 'Choose another status to view this student’s requests.'
                            : 'This student has no concession requests yet.'
                      }
                      action={
                        firstPopulatedTab && (
                          <Button
                            size="small"
                            variant="outlined"
                            color="inherit"
                            onClick={() => {
                              setActiveTab(firstPopulatedTab.value);
                              document
                                .getElementById(`${statusId}-${firstPopulatedTab.value}-tab`)
                                ?.focus();
                            }}
                          >
                            View {firstPopulatedTab.label.toLowerCase()} requests
                          </Button>
                        )
                      }
                      slotProps={{ img: { maxWidth: { xs: 88, sm: 192 } } }}
                      sx={{ py: { xs: 3, sm: 4 }, height: 'auto' }}
                    />
                  ) : (
                    <Box sx={requestGridSx}>
                      {activeItems.map((item) => (
                        <ConcessionItemCard
                          key={item.studentConcessionTypeRequestId}
                          item={item}
                          onViewDetails={(request) =>
                            setDetailSelection({ item: request, scopeKey: detailScopeKey })
                          }
                          onEdit={(request) => onEdit?.(request)}
                          onApprove={handleApproveClick}
                          approvalChecking={isCheckingApproval}
                          onReject={handleRejectClick}
                          onOpenDocs={handleOpenDocs}
                          onDelete={handleDelete}
                        />
                      ))}
                    </Box>
                  )}
                </>
              )}
            </Box>
          ))}
        </Stack>
      </Scrollbar>

      {detailItem && (
        <ConcessionRequestDetails
          key={detailItem.studentConcessionTypeRequestId}
          open
          item={detailItem}
          student={data?.studentDetails}
          academicYear={currentYear?.name}
          onClose={() => setDetailSelection(null)}
        />
      )}

      {/* ── Footer ────────────────────────────────────────────── */}
      <Box
        sx={{
          flexShrink: 0,
          borderTop: 1,
          borderColor: 'divider',
          px: { xs: 1.5, sm: 2 },
          py: 1.5,
          display: 'flex',
          justifyContent: 'flex-end',
        }}
      >
        <CancelButton
          buttonText="Close"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          onClick={onClose}
        />
      </Box>
      <ConfirmDialog
        open={deleteDialog.value}
        onClose={() => {
          setSelectedItem(null);
          deleteDialog.onFalse();
        }}
        title="Delete"
        content={
          <Stack spacing={2}>
            <ConcessionDialogStudentDetails student={student} />
            <Typography variant="body2">
              Are you sure you want to delete concession{' '}
              <strong>&quot;{selectedItem?.concessionTypeName}&quot;</strong>?
            </Typography>
          </Stack>
        }
        action={
          <LoadingButton
            startIcon={<Iconify icon="mdi:delete-outline" />}
            loading={isDeleteLoading}
            variant="contained"
            color="error"
            size="small"
            onClick={async () => {
              if (!selectedItem) return;
              await deleteConcessionApplication({
                concessionRequestId: selectedItem.studentConcessionTypeRequestId,
                requestConcurrencyStamp: selectedItem.concurrencyStamp,
                idempotencyKey:
                  deleteCommandKey.current ||
                  (deleteCommandKey.current = window.crypto.randomUUID()),
              });
              deleteDialog.onFalse();
              setSelectedItem(null);
            }}
            // startIcon={<Iconify icon={GlobalIcons.delete} />}
          >
            Yes
          </LoadingButton>
        }
      />
      {approvalRequest?.scopeKey === detailScopeKey && (
        <ConcessionApprovalDialog
          academicYearId={currentYear?.id}
          academicYearName={currentYear?.name}
          requestId={approvalRequest.requestId}
          student={student}
          concessionName={approvalRequest.item.concessionTypeName}
          initialPreview={approvalRequest.preview}
          refreshPreview={() => prepareApproval(approvalRequest.requestId)}
          onClose={() => setApprovalRequest(null)}
        />
      )}
      {rejectDialog.value && selectedItem && (
        <ReasonApprovalForm
          asDialog
          selectedConcession={{
            ...student,
            ...selectedItem,
          }}
          onClose={() => {
            rejectDialog.onFalse();
            setSelectedItem(null);
          }}
        />
      )}

      {/* ── Admin Document Dialog ────────────────────────────────────────────── */}
      {selectedItem && docDialog.value && (
        <AdminDocumentDialog
          open={docDialog.value}
          item={selectedItem}
          student={student}
          studentConcessionTypeRequestId={selectedItem.studentConcessionTypeRequestId}
          canView={canViewDocuments}
          canUpload={
            canUploadDocuments &&
            selectedItem.status === ConcessionStatusType.Draft &&
            (selectedItem.availableActions?.includes('upload-document') ?? true) &&
            Boolean(selectedItem.requiredDocuments?.length)
          }
          onClose={() => {
            docDialog.onFalse();
            setSelectedItem(null);
          }}
          onRefresh={() => {}}
        />
      )}
    </>
  );
};

export default ViewConcessionRequest;
