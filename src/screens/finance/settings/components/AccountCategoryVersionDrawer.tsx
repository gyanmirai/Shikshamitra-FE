'use client';

import type { PolicyVersion } from 'src/screens/finance/policies/hooks/useFinancePolicyVersion';

import { alpha } from '@mui/material/styles';
import { Label } from 'src/components/label';
import { Scrollbar } from 'src/components/scrollbar';
import { useId, useRef, useMemo, useState, useEffect } from 'react';
import { Box, Alert, Stack, Paper, Drawer, Button, Typography } from '@mui/material';
import VersionSidebar from 'src/screens/finance/policies/components/version/VersionSidebar';
import VersionDiffTable from 'src/screens/finance/policies/components/version/VersionDiffTable';
import FinancePolicySkeleton from 'src/screens/finance/policies/components/FinancePolicySkeleton';
import FinancePolicyDrawerHeader from 'src/screens/finance/policies/components/FinancePolicyDrawerHeader';
import PolicyHistoryPagination from 'src/screens/finance/policies/components/version/PolicyHistoryPagination';

import {
  formatHistoryField,
  formatHistoryValue,
  formatHistoryAction,
  type AccountSettingHistoryItem,
  hasCategoryHistoryValueChanged,
} from './account-setting-history-formatters';

interface Props {
  open: boolean;
  title: string;
  recordType: 'Income category' | 'Expense category' | 'Bank account';
  data?: { items?: AccountSettingHistoryItem[]; totalCount?: number };
  page?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  onClose: () => void;
}

const CATEGORY_HISTORY_FIELDS = new Set([
  'Name',
  'Description',
  'IsActive',
  'EffectiveFrom',
  'EffectiveTo',
  'DeactivationReason',
]);

// Setting values are rendered as literal audit values rather than policy reference lookups.
const renderCategoryValue = (field: string, value: unknown) => {
  if (field === 'Status' && (value === 'Active' || value === 'Inactive')) {
    return <Label color={value === 'Active' ? 'success' : 'error'}>{value}</Label>;
  }
  return (
    <Typography variant="body2" sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
      {String(value)}
    </Typography>
  );
};

export default function AccountCategoryVersionDrawer({
  open,
  title,
  recordType,
  data,
  page = 0,
  pageSize = 50,
  onPageChange,
  isLoading,
  isError,
  onRetry,
  onClose,
}: Props) {
  const titleId = useId();
  const drawerPaperRef = useRef<HTMLDivElement>(null);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);
  useEffect(() => {
    setSelectedVersionId(null);
  }, [open, title]);

  const isCategory = recordType !== 'Bank account';
  const versions = useMemo<PolicyVersion[]>(
    () =>
      [...(data?.items ?? [])]
        .sort((a, b) => b.versionNumber - a.versionNumber)
        .map((item) => ({
          eventId: item.id,
          versionNumber: item.versionNumber,
          actor:
            item.changeAction === 'unavailable'
              ? 'Editor not recorded'
              : item.actorName || (item.actorId ? 'Unknown user' : 'System'),
          date: item.changeTime || '',
          createdAt: item.changeTime || '',
          action: item.changeAction,
          status: formatHistoryAction(item.changeAction),
          summary: formatHistoryAction(item.changeAction),
          changedFields:
            item.changeAction === 'unavailable'
              ? []
              : (item.changedFields ?? [])
                  .filter(
                    (field) =>
                      !isCategory ||
                      (CATEGORY_HISTORY_FIELDS.has(field.fieldName) &&
                        hasCategoryHistoryValueChanged(field.originalValue, field.newValue))
                  )
                  .map((field) => ({
                    field: formatHistoryField(field.fieldName),
                    oldValue: formatHistoryValue(field.originalValue, field.fieldName),
                    newValue: formatHistoryValue(field.newValue, field.fieldName),
                  })),
        })),
    [data, isCategory]
  );
  const selectedVersion =
    versions.find((version) => version.eventId === selectedVersionId) ?? versions[0];
  const hasRecordedFields = Boolean(
    data?.items?.find((item) => item.id === selectedVersion?.eventId)?.changedFields?.length
  );
  const drawerTitle = `${recordType.replace(/\b\w/g, (letter) => letter.toUpperCase())} Version History`;
  const totalCount = data?.totalCount ?? versions.length;
  const handlePageChange = (nextPage: number) => {
    drawerPaperRef.current?.focus();
    onPageChange?.(nextPage);
  };
  const pagination = onPageChange && totalCount > pageSize && (
    <PolicyHistoryPagination
      page={page}
      pageSize={pageSize}
      totalCount={totalCount}
      onPageChange={handlePageChange}
      ariaLabel="Version history pages"
    />
  );
  const backToLatest = page > 0 && onPageChange && (
    <Button size="small" onClick={() => handlePageChange(0)} sx={{ mt: 1 }}>
      Back to latest versions
    </Button>
  );

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        backdrop: { sx: { bgcolor: (theme) => alpha(theme.palette.common.black, 0.32) } },
      }}
      PaperProps={{
        ref: drawerPaperRef,
        role: 'dialog',
        tabIndex: -1,
        'aria-modal': true,
        'aria-labelledby': titleId,
        sx: { width: { xs: '100%', sm: 'min(960px, 96vw)' }, maxWidth: '100%' },
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: 1,
          minHeight: 0,
          bgcolor: 'background.neutral',
        }}
      >
        <FinancePolicyDrawerHeader
          title={drawerTitle}
          titleId={titleId}
          helpText={`${title}. Review recorded changes, who made them, and the values before and after each change. Select a version from the newest-first list. Times use ${Intl.DateTimeFormat().resolvedOptions().timeZone}.`}
          onClose={onClose}
        />
        {isLoading ? (
          <Scrollbar sx={{ flex: 1, minHeight: 0, '& .simplebar-content': { p: 2 } }}>
            <FinancePolicySkeleton label="Loading version history" />
          </Scrollbar>
        ) : isError ? (
          <Box sx={{ p: 3, flex: 1 }}>
            <Alert
              severity="error"
              action={
                onRetry && (
                  <Button size="small" color="inherit" onClick={onRetry}>
                    Retry
                  </Button>
                )
              }
            >
              Version history could not be loaded. Please try again.
            </Alert>
            {backToLatest}
          </Box>
        ) : selectedVersion ? (
          <Box
            sx={{
              display: 'flex',
              flexDirection: { xs: 'column', md: 'row' },
              flex: 1,
              minHeight: 0,
              overflow: 'hidden',
              p: 2,
              gap: 1,
            }}
          >
            <Box
              sx={{
                width: { xs: '100%', md: 248 },
                height: { md: '100%' },
                flexShrink: 0,
                minHeight: 0,
              }}
            >
              <VersionSidebar
                key={`${title}-${open}-${page}`}
                versions={versions}
                isLatestPage={page === 0}
                selectedVersionId={selectedVersion.eventId}
                onSelectVersion={setSelectedVersionId}
                pagination={pagination}
                compact
              />
            </Box>
            <Scrollbar sx={{ flex: 1, minHeight: 0, minWidth: 0 }}>
              <Stack spacing={1} sx={{ pr: { xs: 0.5, sm: 1 }, pb: 1 }}>
                <VersionDiffTable
                  selectedVersion={selectedVersion}
                  renderFieldValue={renderCategoryValue}
                  showChangeReason={false}
                  compact
                  noChangesMessage={
                    isCategory && hasRecordedFields && selectedVersion.action !== 'unavailable'
                      ? 'No changes to display for this version.'
                      : undefined
                  }
                  collapsibleChanges
                />
                {selectedVersion.changedFields.length === 0 &&
                  (selectedVersion.action === 'unavailable' ||
                    (selectedVersion.action === 'created' && !hasRecordedFields)) && (
                    <Alert severity="info">
                      {selectedVersion.action === 'unavailable'
                        ? 'Changes and editor were not recorded for this older version.'
                        : 'Record created. Field-level details were not recorded.'}
                    </Alert>
                  )}
              </Stack>
            </Scrollbar>
          </Box>
        ) : (
          <Box sx={{ p: 3, flex: 1 }}>
            <Paper variant="outlined" sx={{ p: 3, borderRadius: 2, textAlign: 'center' }}>
              <Typography variant="subtitle2">
                {page > 0 ? 'No versions on this page' : 'No history recorded yet'}
              </Typography>
              {page === 0 && (
                <Typography variant="body2" color="text.secondary">
                  Recorded changes to this {recordType.toLowerCase()} will appear here.
                </Typography>
              )}
              {backToLatest}
            </Paper>
          </Box>
        )}
      </Box>
    </Drawer>
  );
}
