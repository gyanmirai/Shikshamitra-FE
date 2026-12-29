'use client';

import type { RootState } from 'src/redux/store';
import type { IColumn } from 'src/components/customizabaleTable/types';

import * as Yup from 'yup';
import { useState } from 'react';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { fDate } from 'src/utils/format-time';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { shikshaMitraToast } from 'src/components/toast';
import { studentPaths } from 'src/constants/student-menu';
import { hasGrantedPermission } from 'src/utils/permissions';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Box, Stack, Paper, Button, TextField, Typography, DialogActions } from '@mui/material';
import {
  downloadRecordPdf,
  useVoidRecordDocumentMutation,
  useReprintRecordDocumentMutation,
  useDownloadRecordDocumentMutation,
} from 'src/redux/student/records/student-record-documents-api';

import { recordsQueryUrl } from './records-url-state';
import { useIssuedCardHistory } from './use-issued-card-history';
import DocumentHistoryActions from './components/document-history-actions';
import StudentDirectoryAcademicFilters from './student-directory-academic-filters';

type HistoryRow = {
  id: string;
  number: string;
  date?: string | null;
  status: string;
  studentName: string;
  grNumber?: string | null;
  classDivision: string;
};

export default function StudentIssuedCardHistory() {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const currentYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const canView = hasGrantedPermission(permissions, 'Students.Records.StudentICard.View');
  const canIssue = hasGrantedPermission(permissions, 'Students.Records.StudentICard.Add');
  const issued = useIssuedCardHistory(canView, currentYearId);
  const assignmentHref = issued.ready
    ? recordsQueryUrl(studentPaths.records.studentICard, '', {
        board: issued.scope.board,
        medium: issued.scope.medium,
      })
    : studentPaths.records.studentICard;
  const [failure, setFailure] = useState<string | null>(null);
  const [decision, setDecision] = useState<{
    action: 'Reprint' | 'Void';
    row: HistoryRow;
  } | null>(null);
  const [download, downloadState] = useDownloadRecordDocumentMutation();
  const [reprint, reprintState] = useReprintRecordDocumentMutation();
  const [voidDocument, voidState] = useVoidRecordDocumentMutation();
  const busy = downloadState.isLoading || reprintState.isLoading || voidState.isLoading;

  const decisionForm = useFormik({
    initialValues: { reason: '' },
    validationSchema: Yup.object({
      reason: Yup.string()
        .trim()
        .min(5, 'Enter at least 5 characters.')
        .max(2000)
        .required('Enter a reason.'),
    }),
    onSubmit: async (values) => {
      if (!decision || !canView || !canIssue) return;
      setFailure(null);
      try {
        const request = { kind: 'ids' as const, id: decision.row.id, reason: values.reason.trim() };
        if (decision.action === 'Reprint') {
          downloadRecordPdf(await reprint(request).unwrap(), `${decision.row.number}.pdf`);
        } else {
          await voidDocument(request).unwrap();
        }
        setDecision(null);
        decisionForm.resetForm();
        shikshaMitraToast.success({ message: `${decision.action} recorded.` });
      } catch {
        setFailure(
          'The action could not be completed. Check your access and refresh the record before retrying.'
        );
      }
    },
  });
  const clearDecision = () => {
    if (busy) return;
    setDecision(null);
    decisionForm.resetForm();
  };
  const history: HistoryRow[] = (
    issued.ready && !issued.query.isError ? (issued.query.currentData?.items ?? []) : []
  ).map((row) => ({
    id: row.id,
    number: row.cardNumber,
    date: row.issuedAt,
    status: row.status,
    studentName: row.studentName,
    grNumber: row.grNumber,
    classDivision: [row.standardName, row.divisionName].filter(Boolean).join(' / ') || '—',
  }));
  const columns: IColumn[] = [
    { id: 'studentName', label: 'Student', minWidth: 220 },
    { id: 'grNumber', label: 'GR number', minWidth: 140, render: (value: string) => value || '—' },
    { id: 'classDivision', label: 'Class / Division', minWidth: 160 },
    { id: 'number', label: 'Card number', minWidth: 200 },
    { id: 'date', label: 'Issued', minWidth: 130, render: (value) => (value ? fDate(value) : '—') },
    {
      id: 'status',
      label: 'Status',
      minWidth: 110,
      render: (value) => (
        <Label color={value === 'Cancelled' || value === 'Voided' ? 'error' : 'success'}>
          {value}
        </Label>
      ),
    },
    {
      id: 'actions',
      label: 'Actions',
      isSort: false,
      isFilter: false,
      align: 'right',
      minWidth: 160,
      sticky: true,
      stickyPosition: 'right',
      excludeFromExport: true,
      render: (_value, data) => {
        const row = data as HistoryRow;
        const disabled = busy || ['Cancelled', 'Voided'].includes(row.status);
        return (
          <DocumentHistoryActions
            number={row.number}
            actions={[
              {
                label: 'Download',
                icon: 'solar:download-minimalistic-bold',
                disabled,
                onClick: async () => {
                  try {
                    downloadRecordPdf(
                      await download({ kind: 'ids', id: row.id }).unwrap(),
                      `${row.number}.pdf`
                    );
                  } catch {
                    setFailure('This document could not be downloaded.');
                  }
                },
              },
              ...(canIssue
                ? [
                    {
                      label: 'Reprint',
                      icon: 'solar:printer-bold',
                      disabled,
                      onClick: () => setDecision({ action: 'Reprint', row }),
                    },
                    {
                      label: 'Void',
                      icon: 'solar:trash-bin-trash-bold',
                      disabled,
                      danger: true,
                      onClick: () => setDecision({ action: 'Void', row }),
                    },
                  ]
                : []),
            ]}
          />
        );
      },
    },
  ];
  const { query, options, scope, ready } = issued;
  return (
    <Box
      sx={{
        height: { xs: 'auto', sm: 1 },
        minHeight: { xs: 1, sm: 0 },
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
      }}
    >
      <CustomBreadcrumbs
        heading="I-Card"
        sx={{ flexShrink: 0 }}
        slotProps={{
          action: { alignSelf: { xs: 'flex-end', md: 'center' } },
          heading: {},
          moreLink: {},
          breadcrumbs: {},
        }}
        description="Browse issued cards by students’ current saved academic placement. Original issued card details are retained."
        links={[
          { name: 'Student', href: studentPaths.dashboard },
          { name: 'Student Records', href: studentPaths.records.root },
          { name: 'I-Card Assignment', href: assignmentHref },
          { name: 'Issued cards' },
        ]}
        action={
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap justifyContent="flex-end">
            {canView && (
              <Button
                component={RouterLink}
                href={studentPaths.records.settingsSections.iCardTemplates}
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<Iconify icon={GlobalIcons.back} />}
              >
                View templates
              </Button>
            )}
            {canIssue && canView && (
              <Button
                component={RouterLink}
                href={assignmentHref}
                size="small"
                variant="contained"
                startIcon={<Iconify icon={GlobalIcons.addIcon} />}
              >
                Create I-Card
              </Button>
            )}
          </Stack>
        }
      />
      {!canView ? (
        <StudentFeedback notificationKey="STU-0884" presentation="persistent" severity="warning">
          You do not have permission to view this document type.
        </StudentFeedback>
      ) : (
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 1,
          }}
        >
          <Paper variant="outlined" sx={{ p: 1, flexShrink: 0 }}>
            <StudentDirectoryAcademicFilters
              scope={scope}
              options={options.currentData}
              isLoading={options.isLoading || (options.isFetching && !options.currentData)}
              disabled={busy || !currentYearId || options.isError}
              onChange={(changes) => issued.update({ ...changes, page: 0 })}
            />
          </Paper>
          {options.isError && (
            <StudentFeedback
              notificationKey="STU-0853"
              presentation="toast"
              severity="error"
              toastAction={<Button onClick={() => options.refetch()}>Retry</Button>}
            >
              Academic filters could not be loaded. Your selections have been kept.
            </StudentFeedback>
          )}
          {currentYearId && options.currentData && !options.isError && !scope.ready && (
            <StudentFeedback
              notificationKey="STU-0854"
              presentation="inline"
              severity="warning"
              action={
                <Button
                  onClick={() =>
                    issued.update({
                      board: undefined,
                      medium: undefined,
                      class: undefined,
                      division: undefined,
                      page: 0,
                    })
                  }
                >
                  Reset academic filters
                </Button>
              }
            >
              Some academic selections are unavailable. Choose an available board and medium.
            </StudentFeedback>
          )}
          {failure && (
            <StudentFeedback
              notificationKey="STU-0887"
              presentation="persistent"
              severity="error"
              onClose={() => setFailure(null)}
            >
              {failure}
            </StudentFeedback>
          )}
          {query.isError && ready && (
            <StudentFeedback
              notificationKey="STU-0888"
              presentation="toast"
              severity="error"
              toastAction={<Button onClick={() => query.refetch()}>Retry</Button>}
            >
              Issue history could not be loaded.
            </StudentFeedback>
          )}
          {downloadState.isLoading && (
            <Typography variant="caption" role="status">
              Downloading document…
            </Typography>
          )}
          <CustomizableTable
            key={`ids:${currentYearId}:${scope.board}:${scope.medium}:${scope.classes.join()}:${scope.divisions.join()}`}
            tableId="student-record-ids-history"
            tableTitle="Issued cards"
            columns={columns}
            data={history}
            isLoading={(query.isFetching && !query.currentData) || options.isLoading}
            isRefreshing={query.isFetching && !!query.currentData}
            {...issued.tableProps}
            isPagination
            isSearch
            noDataText={
              !currentYearId
                ? 'Select an academic year to see issued cards.'
                : options.isError
                  ? 'Academic filters could not be loaded. Use Retry in the notification.'
                  : !ready
                    ? 'Choose an available board and medium to see issued cards.'
                    : query.isError
                      ? 'Issued cards could not be loaded. Use Retry in the notification.'
                      : 'No issued cards match your search or academic filters.'
            }
            wrapperProps={{
              sx: {
                flex: { xs: '0 0 auto', sm: 1 },
                height: { xs: 400, sm: 'auto' },
                minHeight: { xs: 400, sm: 0 },
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
              },
            }}
            tableContainerProps={{ sx: { height: 1 } }}
          />
        </Box>
      )}
      <CustomDialog
        open={!!decision && canView && canIssue}
        handleClose={clearDecision}
        title={`${decision?.action ?? 'Review'} ${decision?.row.number ?? 'document'}`}
        maxWidth="sm"
        disableClose={busy}
        guardUnsavedChanges
        hasUnsavedChanges={decisionForm.dirty}
        onSubmit={(event) => {
          event.preventDefault();
          decisionForm.submitForm();
        }}
      >
        <DialogScrollContent>
          <FormBusyRegion busy={busy} label="Recording document decision…">
            <Stack spacing={2}>
              <Typography variant="body2">
                {decision?.action === 'Void'
                  ? 'This document will remain in history and further downloads will be blocked.'
                  : 'Print the original saved document with the same number.'}
              </Typography>
              <TextField
                disabled={busy}
                label="Reason"
                required
                multiline
                minRows={2}
                name="reason"
                value={decisionForm.values.reason}
                onChange={decisionForm.handleChange}
                onBlur={decisionForm.handleBlur}
                error={!!decisionForm.touched.reason && !!decisionForm.errors.reason}
                helperText={decisionForm.touched.reason && decisionForm.errors.reason}
              />
              {failure && (
                <StudentFeedback
                  notificationKey="STU-0890"
                  presentation="persistent"
                  severity="error"
                >
                  {failure}
                </StudentFeedback>
              )}
            </Stack>
          </FormBusyRegion>
        </DialogScrollContent>
        <DialogActions>
          <Button disabled={busy} onClick={clearDecision}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color={decision?.action === 'Void' ? 'error' : 'primary'}
            type="submit"
            loading={busy}
            disabled={busy}
          >
            {decision?.action ?? 'Save'}
          </Button>
        </DialogActions>
      </CustomDialog>
    </Box>
  );
}
