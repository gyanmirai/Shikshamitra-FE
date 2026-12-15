import type { IColumn } from 'src/components/customizabaleTable/types';
import type { BulkAdmissionOfferingResult } from 'src/redux/student/admissions/admission-offerings-api';

import { useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Stack, IconButton, Typography } from '@mui/material';

import {
  bulkOfferingFieldLabels,
  getBulkOfferingFieldIssues,
  bulkOfferingValidationFields,
} from './bulk-admission-offering-validation';

import type { BulkOfferingValues } from './bulk-admission-offering-model';

type Props = {
  preview: BulkAdmissionOfferingResult | null;
  canCreate: boolean;
  standardNameById: Record<string, string>;
  onEdit?: () => void;
  busy?: boolean;
};

export function BulkAdmissionOfferingPreview({
  preview,
  canCreate,
  standardNameById,
  onEdit,
  busy = false,
}: Props) {
  const [collapsedPreview, setCollapsedPreview] = useState<Props['preview']>();
  const items = preview?.items ?? [];
  const blockedCount = items.filter((item) => !item.canSaveInactive).length;
  const fieldIssues = getBulkOfferingFieldIssues(preview, standardNameById);
  const configurationIssues = Object.entries(fieldIssues).filter(
    ([field]) => field !== 'standardIds'
  );
  const sharedMessages =
    items.length > 1
      ? [
          ...new Set(
            items[0].errors
              .filter(
                (error) =>
                  !bulkOfferingValidationFields[error.code] &&
                  items.every((item) =>
                    item.errors.some(
                      (entry) => entry.code === error.code && entry.message === error.message
                    )
                  )
              )
              .map((error) => error.message)
          ),
        ]
      : [];
  const rows = items.map((item) => ({
    ...item,
    id: item.standardId,
    className: standardNameById[item.standardId] || 'Selected Class',
    messages: [
      ...new Set(
        item.errors
          .filter(
            (error) =>
              !bulkOfferingValidationFields[error.code] ||
              bulkOfferingValidationFields[error.code] === 'standardIds'
          )
          .map((error) => error.message)
      ),
    ].filter((message) => !sharedMessages.includes(message)),
  }));
  const columns: IColumn[] = [
    {
      id: 'className',
      label: 'Class',
      minWidth: 96,
      rowHeader: true,
      isSort: false,
      isFilter: false,
      cellSx: { verticalAlign: 'top' },
      render: (className: string, raw) => {
        const item = raw as (typeof rows)[number];
        return (
          <Stack spacing={0.5} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            <Typography variant="subtitle2">{className}</Typography>
            {item.messages.length > 0 ? (
              <Box component="ul" sx={{ my: 0.5, pl: 2 }}>
                {item.messages.map((message) => (
                  <Typography
                    component="li"
                    key={message}
                    variant="body2"
                    color={item.canSaveInactive ? 'text.secondary' : 'error.main'}
                  >
                    {message}
                  </Typography>
                ))}
              </Box>
            ) : !item.canSaveInactive && !item.errors.length ? (
              <Typography variant="body2" color="error.main">
                This class could not be validated. Go Back and preview it again.
              </Typography>
            ) : null}
          </Stack>
        );
      },
    },
    {
      id: 'code',
      label: 'Offering Code',
      minWidth: 112,
      isSort: false,
      isFilter: false,
      cellSx: { verticalAlign: 'top' },
      render: (code: string) => (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ fontFamily: 'monospace', overflowWrap: 'anywhere' }}
        >
          {code}
        </Typography>
      ),
    },
    {
      id: 'canSaveInactive',
      label: 'Status',
      width: 128,
      minWidth: 112,
      isSort: false,
      isFilter: false,
      align: 'center',
      headerAlign: 'center',
      sticky: true,
      stickyPosition: 'right',
      cellSx: { verticalAlign: 'middle' },
      render: (canSaveInactive: boolean) => (
        <Label color={canSaveInactive ? 'success' : 'error'}>
          {canSaveInactive ? 'Ready to Create' : 'Cannot Create'}
        </Label>
      ),
    },
  ];

  return (
    <FormSectionCard
      icon="mdi:clipboard-check-outline"
      title="Preview Offerings"
      descriptionTooltip="Check each class and offering code before creating the batch."
      collapsible
      expanded={collapsedPreview !== preview}
      onExpandedChange={(expanded) => setCollapsedPreview(expanded ? undefined : preview)}
      action={
        items.length > 0 && onEdit ? (
          <CustomTooltip title="Edit offering configuration">
            <Box component="span" sx={{ display: 'inline-flex' }}>
              <IconButton
                type="button"
                size="small"
                aria-label="Edit offering configuration"
                disabled={busy}
                onClick={onEdit}
              >
                <Iconify icon={GlobalIcons.edit} width={18} aria-hidden />
              </IconButton>
            </Box>
          </CustomTooltip>
        ) : undefined
      }
      titleTypographyProps={{ sx: { fontSize: { xs: '1rem', sm: '1.05rem' }, fontWeight: 700 } }}
    >
      {!items.length ? (
        <StudentFeedback notificationKey="STU-0302" presentation="inline" severity="warning">
          No offerings to preview. Go Back and select at least one class.
        </StudentFeedback>
      ) : (
        <>
          {!canCreate && (
            <Box>
              <Typography variant="subtitle2">
                {blockedCount
                  ? `${blockedCount} of ${items.length} ${items.length === 1 ? 'class needs' : 'classes need'} changes`
                  : 'This batch cannot be created yet.'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Resolve the class issues before creating offerings.
              </Typography>
            </Box>
          )}

          {configurationIssues.length > 0 && (
            <Box sx={{ p: 1.5, borderRadius: 1, bgcolor: 'background.neutral' }}>
              <Typography variant="subtitle2">Configuration Checks</Typography>
              <Stack spacing={1} sx={{ mt: 1 }}>
                {configurationIssues.map(([field, issue]) => (
                  <Box key={field}>
                    <Typography variant="caption" color="text.secondary">
                      {bulkOfferingFieldLabels[field as keyof BulkOfferingValues]}
                    </Typography>
                    <Typography
                      variant="body2"
                      color={issue.blocking ? 'error.main' : 'text.secondary'}
                      sx={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}
                    >
                      {issue.blocking ? '' : 'Before Activation: '}
                      {issue.message}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </Box>
          )}

          {sharedMessages.length > 0 && (
            <Box sx={{ p: 1.5, borderRadius: 1, bgcolor: 'background.neutral' }}>
              <Typography variant="subtitle2">Other Checks</Typography>
              <Box component="ul" sx={{ mt: 0.5, mb: 0, pl: 2.5 }}>
                {sharedMessages.map((message) => (
                  <Typography
                    component="li"
                    key={message}
                    variant="body2"
                    color="text.secondary"
                    sx={{ overflowWrap: 'anywhere' }}
                  >
                    {message}
                  </Typography>
                ))}
              </Box>
            </Box>
          )}

          {/* Embedded review: the drawer body owns vertical scrolling; every class stays visible. */}
          <CustomizableTable
            tableId="bulk-admission-offering-preview"
            tableTitle="Offerings to Create"
            columns={columns}
            data={rows}
            showToolbar={false}
            isSearch={false}
            isFilter={false}
            isPagination={false}
            isShowedDense={false}
            wrapperProps={{ sx: { height: 'auto', minWidth: 0, flex: 'none' } }}
            tableContainerProps={{
              sx: {
                height: 'auto',
                flex: 'none',
                '& .MuiTableCell-root': { px: { xs: 1, sm: 2 } },
              },
            }}
          />
        </>
      )}
    </FormSectionCard>
  );
}
