import type { ReactNode } from 'react';
import type {
  DeletionReview,
  DeletionReviewItem,
  DeletionDependency,
} from 'src/types/deletion-review';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { useId, useRef, useState, useEffect } from 'react';
import CustomAccordion from 'src/components/custom-accordian';
import { LoadingButton } from 'src/components/loading-button';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { Box, Paper, Stack, Button, Typography, AccordionSummary } from '@mui/material';

type Props = {
  reviewLabel: string;
  review?: DeletionReview;
  isLoading: boolean;
  loadError?: { message: string; canRetry: boolean };
  getResourceLabel?: (item: DeletionReviewItem) => string;
  contextIcon?: string;
  closeOnBlocked?: boolean;
  maxWidth?: 'xs' | 'sm';
  confirmationContext?: string;
  onRefresh: () => Promise<unknown>;
  onDelete: (item: DeletionReviewItem) => Promise<void>;
  onClose: () => void;
  onDeleted?: () => void;
};

function canDeleteDependency(
  dependency: DeletionDependency
): dependency is DeletionDependency & DeletionReviewItem {
  return dependency.canDelete && Boolean(dependency.id && dependency.concurrencyStamp);
}

function ReviewDisclosure({
  title,
  icon,
  expanded,
  onToggle,
  children,
}: {
  title: string;
  icon: string;
  expanded: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const id = useId();

  return (
    <Paper
      variant="outlined"
      sx={{
        borderRadius: 2,
        overflow: 'hidden',
        '& .MuiAccordion-root': { bgcolor: 'transparent' },
        '& .MuiAccordion-root.Mui-expanded': { m: 0 },
        '& .MuiAccordionDetails-root': { p: 0 },
      }}
    >
      <CustomAccordion
        title={title}
        expanded={expanded}
        onChange={onToggle}
        summary={
          <AccordionSummary
            id={`${id}-summary`}
            aria-controls={`${id}-details`}
            expandIcon={<Iconify icon="mdi:chevron-down" width={20} aria-hidden />}
            sx={{
              px: 2,
              '&.Mui-expanded': { borderBottom: 1, borderColor: 'divider' },
              '&:focus-visible': { outlineOffset: '-2px' },
            }}
          >
            <Stack component="span" direction="row" spacing={1} alignItems="center">
              <Iconify icon={icon} width={20} aria-hidden />
              <Typography component="span" variant="subtitle2" color="text.primary">
                {title}
              </Typography>
            </Stack>
          </AccordionSummary>
        }
        content={children}
      />
    </Paper>
  );
}

function SavedRecords({ records }: { records: DeletionReview['records'] }) {
  const groupLabels: Partial<Record<string, string>> = {
    Application: 'Applications',
    Inquiry: 'Inquiries',
  };
  const groups = new Map<string, DeletionReview['records']>();
  records.forEach((record) => {
    const group = groups.get(record.label) ?? [];
    group.push(record);
    groups.set(record.label, group);
  });

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
        gap: 2,
        px: 2,
        py: 1.5,
      }}
    >
      {Array.from(groups, ([label, entries]) => (
        <Box key={label} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          <Typography variant="subtitle2" color="text.primary">
            {groupLabels[label] ?? label}
          </Typography>
          <Stack component="ul" spacing={0.5} sx={{ m: 0, mt: 0.5, p: 0, listStyle: 'none' }}>
            {entries.map(({ number }, index) => (
              <Typography
                component="li"
                variant="body2"
                color="text.primary"
                key={`${number}-${index}`}
              >
                {number || 'Reference unavailable'}
              </Typography>
            ))}
          </Stack>
        </Box>
      ))}
    </Box>
  );
}

export function DependencyDeletionDialog({
  reviewLabel,
  review,
  isLoading,
  loadError: reviewError,
  getResourceLabel,
  contextIcon,
  closeOnBlocked = false,
  maxWidth = 'xs',
  confirmationContext,
  onRefresh,
  onDelete,
  onClose,
  onDeleted,
}: Props) {
  const [selected, setSelected] = useState<DeletionReviewItem>();
  const [stayOnReview, setStayOnReview] = useState(false);
  const [isSubmitting, setSubmitting] = useState(false);
  const [section, setSection] = useState<'records' | 'dependencies' | null>('records');
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [isRefreshing, setRefreshing] = useState(false);
  const submitting = useRef(false);
  const lastReviewNotice = useRef<string>(undefined);
  const rejectedDeletion = useRef(false);

  const loadError =
    reviewError ??
    (refreshFailed
      ? { message: 'Unable to refresh the deletion review.', canRetry: true }
      : undefined);
  const records = review?.records ?? [];
  const dependencies = review?.dependencies ?? [];
  const blocker =
    review?.blockedReason ||
    (records.length ? 'Saved records prevent this item from being deleted.' : '');
  const hasProtectedUsage = Boolean(blocker);
  const reviewNotice = loadError?.message || blocker;
  const hasLoadError = Boolean(loadError);
  const dismissBlockedReview = closeOnBlocked && hasProtectedUsage && !hasLoadError;
  const noticeSeverity = loadError?.canRetry ? 'error' : 'warning';
  const checking = isLoading || isRefreshing;

  useEffect(() => {
    if (checking || isSubmitting || lastReviewNotice.current === reviewNotice) return;
    lastReviewNotice.current = reviewNotice;
    if (reviewNotice && (!rejectedDeletion.current || hasLoadError)) {
      shikshaMitraToast[noticeSeverity]({
        message: reviewNotice,
        ...(!hasLoadError && { compact: true }),
      });
    }
    if (dismissBlockedReview) onClose();
  }, [
    dismissBlockedReview,
    hasLoadError,
    checking,
    isSubmitting,
    noticeSeverity,
    onClose,
    reviewNotice,
  ]);
  const original =
    !checking &&
    !loadError &&
    !hasProtectedUsage &&
    review?.canDelete &&
    review.target.concurrencyStamp
      ? review.target
      : undefined;
  const selectionIsCurrent =
    selected &&
    !checking &&
    !loadError &&
    !hasProtectedUsage &&
    [original, ...dependencies.filter(canDeleteDependency)].some(
      (item) =>
        item?.kind === selected.kind &&
        item.id === selected.id &&
        item.concurrencyStamp === selected.concurrencyStamp
    );
  const confirmation = selected
    ? selectionIsCurrent
      ? selected
      : undefined
    : stayOnReview
      ? undefined
      : original;
  const activeSelection = selected && (checking || selectionIsCurrent) ? selected : undefined;
  const confirmsOriginal =
    confirmation?.kind === review?.target.kind && confirmation?.id === review?.target.id;

  const refresh = async () => {
    setRefreshFailed(false);
    setRefreshing(true);
    try {
      await onRefresh();
    } catch {
      setRefreshFailed(true);
    } finally {
      setRefreshing(false);
    }
  };

  const confirm = async () => {
    if (!confirmation || submitting.current || checking || loadError) return;

    submitting.current = true;
    setSubmitting(true);
    rejectedDeletion.current = false;
    try {
      try {
        await onDelete(confirmation);
        if (confirmsOriginal) {
          onDeleted?.();
          onClose();
          return;
        }
      } catch (error) {
        rejectedDeletion.current = true;
        shikshaMitraToast.error({
          message: error instanceof Error ? error.message : 'Unable to delete this item.',
        });
      }
      setStayOnReview(true);
      setSelected(undefined);
      await refresh();
    } finally {
      submitting.current = false;
      setSubmitting(false);
    }
  };

  if (dismissBlockedReview && !checking && !isSubmitting) return null;

  const hasEligibleDependency = !hasProtectedUsage && dependencies.some(canDeleteDependency);
  const linkedExpanded = section === 'dependencies' || (section === 'records' && !records.length);
  const resourceLabel = activeSelection
    ? (getResourceLabel?.(activeSelection) ?? activeSelection.label)
    : reviewLabel;
  const linkedSettings = (
    <Box
      component={hasProtectedUsage ? 'ul' : 'ol'}
      sx={{
        m: 0,
        pl: hasProtectedUsage ? 0 : 4,
        listStyle: hasProtectedUsage ? 'none' : undefined,
      }}
    >
      {dependencies.map((dependency, index) => (
        <Box
          key={
            dependency.id ? `${dependency.kind}-${dependency.id}` : `${dependency.kind}-${index}`
          }
          component="li"
          sx={{
            px: hasProtectedUsage ? 2 : 1,
            py: 1.25,
            '&:not(:last-of-type)': { borderBottom: 1, borderColor: 'divider' },
            '&::marker': { color: 'text.secondary' },
          }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            justifyContent="space-between"
          >
            <Box
              sx={{
                minWidth: 0,
                overflowWrap: 'anywhere',
                flex: 1,
                width: '100%',
                display: 'grid',
                columnGap: 2,
                gridTemplateColumns: {
                  sm: hasProtectedUsage ? 'repeat(2, minmax(0, 1fr))' : '1fr',
                },
              }}
            >
              <Typography variant="subtitle2" color="text.primary">
                {dependency.name}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {dependency.label}
              </Typography>
              {dependency.context && (
                <Stack
                  direction="row"
                  spacing={1}
                  alignItems="flex-start"
                  sx={{ gridColumn: '1 / -1', mt: 0.75 }}
                >
                  {contextIcon && (
                    <Iconify
                      icon={contextIcon}
                      width={16}
                      aria-hidden
                      sx={{ color: 'text.secondary', flexShrink: 0, mt: 0.25 }}
                    />
                  )}
                  <Box
                    component="dl"
                    sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1, m: 0 }}
                  >
                    <Typography component="dt" variant="body2" color="text.secondary">
                      {dependency.context.label}
                    </Typography>
                    <Typography component="dd" variant="body2" color="text.primary" sx={{ m: 0 }}>
                      {dependency.context.value}
                    </Typography>
                  </Box>
                </Stack>
              )}
              {dependency.reason && dependency.reason !== blocker && (
                <Typography variant="body2" color="text.secondary" sx={{ gridColumn: '1 / -1' }}>
                  {dependency.reason}
                </Typography>
              )}
            </Box>
            {!hasProtectedUsage &&
              (canDeleteDependency(dependency) ? (
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  aria-label={`Delete ${dependency.name}`}
                  startIcon={<Iconify icon={GlobalIcons.delete} />}
                  onClick={() => setSelected(dependency)}
                  sx={{ flexShrink: 0, alignSelf: dependency.context ? 'flex-start' : undefined }}
                >
                  Delete
                </Button>
              ) : (
                <Iconify
                  icon={GlobalIcons.lockIcon}
                  width={20}
                  aria-hidden
                  sx={{
                    color: 'text.secondary',
                    flexShrink: 0,
                    display: { xs: 'none', sm: 'inline-flex' },
                  }}
                />
              ))}
          </Stack>
        </Box>
      ))}
    </Box>
  );

  return (
    <ConfirmDialog
      open
      title={`Delete ${resourceLabel}?`}
      titleInfo="The review checks this item for links and records that can prevent deletion."
      icon="error"
      maxWidth={maxWidth}
      showCloseButton
      disableCancel={isSubmitting}
      lockOnActionLoading={false}
      onClose={activeSelection ? () => setSelected(undefined) : onClose}
      content={
        <Stack spacing={2} sx={{ minHeight: 64 }} aria-busy={checking || isSubmitting}>
          {checking ? (
            <Typography variant="body2" role="status" aria-label="Checking deletion eligibility">
              Checking whether this {resourceLabel.toLowerCase()} can be deleted.
            </Typography>
          ) : loadError ? (
            <Stack spacing={1} alignItems="flex-start">
              <Typography variant="body2" color="text.secondary">
                {loadError.message}
              </Typography>
              {loadError.canRetry && (
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  onClick={() => {
                    lastReviewNotice.current = undefined;
                    return refresh();
                  }}
                  startIcon={<Iconify icon={GlobalIcons.refresh} />}
                >
                  Retry
                </Button>
              )}
            </Stack>
          ) : confirmation ? (
            <Stack spacing={1}>
              <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                Are you sure you want to delete <strong>{confirmation.name}</strong>? This action
                cannot be undone.
              </Typography>
              {confirmsOriginal && confirmationContext && (
                <Typography variant="body2" color="text.secondary">
                  {confirmationContext}
                </Typography>
              )}
            </Stack>
          ) : review ? (
            <>
              {hasProtectedUsage ? (
                <Stack spacing={1}>
                  <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                    <strong>{review.target.name}</strong>
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ overflowWrap: 'anywhere' }}
                  >
                    {blocker}
                  </Typography>
                </Stack>
              ) : (
                <Typography variant="subtitle1" sx={{ overflowWrap: 'anywhere' }}>
                  {review.target.name}
                </Typography>
              )}
              {records.length > 0 && (
                <ReviewDisclosure
                  title="Saved records"
                  icon={GlobalIcons.documentIcon}
                  expanded={section === 'records'}
                  onToggle={() => setSection(section === 'records' ? null : 'records')}
                >
                  <SavedRecords records={records} />
                </ReviewDisclosure>
              )}
              {dependencies.length > 0 &&
                (hasProtectedUsage ? (
                  <ReviewDisclosure
                    title="Linked settings"
                    icon="mdi:link-variant"
                    expanded={linkedExpanded}
                    onToggle={() => setSection(linkedExpanded ? null : 'dependencies')}
                  >
                    {linkedSettings}
                  </ReviewDisclosure>
                ) : (
                  <Stack spacing={1}>
                    <Typography variant="subtitle2">Linked settings</Typography>
                    {hasEligibleDependency && (
                      <Typography variant="body2" color="text.secondary">
                        Delete the available settings one at a time, starting at the top.
                      </Typography>
                    )}
                    {!hasEligibleDependency && !original && (
                      <Typography variant="body2" color="text.secondary">
                        Resolve the linked settings before deleting this item.
                      </Typography>
                    )}
                    <Paper variant="outlined" sx={{ borderRadius: 2 }}>
                      {linkedSettings}
                    </Paper>
                  </Stack>
                ))}
              {!hasProtectedUsage && dependencies.length === 0 && (
                <Typography variant="body2" color="text.secondary">
                  {original
                    ? 'No linked records prevent deletion.'
                    : 'This item cannot be deleted.'}
                </Typography>
              )}
            </>
          ) : (
            <Typography variant="body2" color="text.secondary">
              Deletion review unavailable.
            </Typography>
          )}
        </Stack>
      }
      action={
        <LoadingButton
          type="button"
          size="small"
          variant="contained"
          color="error"
          loading={checking || isSubmitting}
          disabled={checking || Boolean(loadError) || (!confirmation && !original)}
          startIcon={<Iconify icon={GlobalIcons.delete} />}
          onClick={confirmation ? confirm : () => setSelected(original)}
        >
          Delete
        </LoadingButton>
      }
    />
  );
}
