'use client';

import type { RootState } from 'src/redux/store';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AttendanceUploadPreview } from 'src/redux/hr/attendanceApi';

import dayjs from 'dayjs';
import { useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { hrPermissions } from 'src/constants/hr-menus';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import CustomizableTable from 'src/screens/hr/components/hr-table';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { Box, Stack, Button, Typography, DialogActions } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { safeHrText, attendanceImportNeedsNewPreview } from 'src/screens/hr/recovery/hr-failure';
import {
  useConfirmAttendanceMutation,
  usePreviewAttendanceMutation,
} from 'src/redux/hr/attendanceApi';

import {
  attendanceImportAccept,
  isSupportedAttendanceImportFile,
  getAttendanceImportFileExtension,
} from './attendance-import-upload-utils';

const rowActions = { create: 'Add', replace: 'Replace', invalid: 'Skip' };
const columns: IColumn[] = [
  { id: 'rowNumber', label: 'Row', minWidth: 56 },
  { id: 'employeeName', label: 'Staff', minWidth: 140, render: (value) => value || 'Unavailable' },
  { id: 'employeeCode', label: 'Staff Code', minWidth: 100 },
  { id: 'attendanceDate', label: 'Date', minWidth: 100 },
  {
    id: 'action',
    label: 'Action',
    minWidth: 88,
    render: (value: keyof typeof rowActions) => rowActions[value],
  },
  { id: 'status', label: 'Status', minWidth: 88 },
  { id: 'timeIn', label: 'Time In', minWidth: 88 },
  { id: 'timeOut', label: 'Time Out', minWidth: 88 },
  { id: 'remarks', label: 'Remarks', minWidth: 130 },
  {
    id: 'issues',
    label: 'Issues',
    minWidth: 220,
    render: (value: string[]) => (
      <Typography variant="body2" sx={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
        {value.join(' ')}
      </Typography>
    ),
  },
];

type Props = {
  disabled?: boolean;
  onImported: (preview: AttendanceUploadPreview) => void;
};

export function AttendanceImportUpload({ disabled, onImported }: Props) {
  const canUpload = useSelector((state: RootState) =>
    hasGrantedPermission(
      state.auth.permissions,
      `${hrPermissions.attendance.biometricAttendance}.Add`
    )
  );
  const input = useRef<HTMLInputElement>(null);
  const pending = useRef(false);
  const [previewAttendance, { isLoading: isPreviewing }] = usePreviewAttendanceMutation();
  const [confirmAttendance, { isLoading: isConfirming }] = useConfirmAttendanceMutation();
  const [review, setReview] = useState<{ fileName: string; preview: AttendanceUploadPreview }>();
  const [error, setError] = useState<{ message: string; needsNewPreview: boolean }>();
  const preview = review?.preview;

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || disabled || !canUpload || pending.current || review) return;

    if (!isSupportedAttendanceImportFile(file)) {
      shikshaMitraToast.error({
        message:
          getAttendanceImportFileExtension(file.name) === 'xls'
            ? 'Save this .xls file as .xlsx or .csv, then upload the converted file.'
            : 'Choose a .csv or .xlsx attendance file.',
      });
      return;
    }

    pending.current = true;
    setError(undefined);
    try {
      const body = new FormData();
      body.append('File', file);
      const result = await previewAttendance(body);
      if (result.data) setReview({ fileName: file.name, preview: result.data });
    } finally {
      pending.current = false;
    }
  };

  const close = () => {
    if (pending.current) return;
    setReview(undefined);
    setError(undefined);
  };

  const confirm = async () => {
    if (
      !canUpload ||
      pending.current ||
      !preview?.canConfirm ||
      !preview.previewToken ||
      error?.needsNewPreview
    )
      return;

    pending.current = true;
    setError(undefined);
    try {
      const result = await confirmAttendance({ previewToken: preview.previewToken }).unwrap();
      setReview(undefined);
      onImported(preview);
      shikshaMitraToast.success({
        message: `Attendance imported. Added ${result.createdCount}, replaced ${result.replacedCount}.`,
      });
    } catch (failure) {
      const problem = parseApiProblemDetail(failure);
      setError({
        message: safeHrText(problem.detail) ?? 'The import could not be confirmed.',
        needsNewPreview: attendanceImportNeedsNewPreview(problem.errorCode),
      });
    } finally {
      pending.current = false;
    }
  };

  if (!canUpload) return null;

  return (
    <>
      <input ref={input} type="file" accept={attendanceImportAccept} onChange={handleFile} hidden />
      <Button
        loading={isPreviewing}
        disabled={disabled || Boolean(review)}
        variant="contained"
        size="small"
        startIcon={<Iconify icon="eva:upload-fill" />}
        onClick={() => input.current?.click()}
      >
        {isPreviewing ? 'Reading file' : 'Upload file'}
      </Button>

      <CustomDialog
        title="Review Attendance Import"
        open={Boolean(preview)}
        maxWidth="lg"
        hasForm={false}
        guardUnsavedChanges={false}
        disableClose={isConfirming}
        handleClose={close}
      >
        {preview && (
          <>
            <DialogScrollContent>
              <Stack spacing={2} minWidth={0} aria-busy={isConfirming}>
                <Stack direction={{ xs: 'column', sm: 'row' }} rowGap={0.5} columnGap={2}>
                  <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
                    {review.fileName}
                  </Typography>
                  {preview.payrollMonth && (
                    <Typography variant="body2" color="text.secondary">
                      {dayjs(`${preview.payrollMonth}-01`).format('MMMM YYYY')}
                    </Typography>
                  )}
                </Stack>
                <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap">
                  <Typography variant="body2">Add {preview.summary.createCount}</Typography>
                  <Typography variant="body2">Replace {preview.summary.replaceCount}</Typography>
                  <Typography variant="body2">Skip {preview.summary.invalidRows}</Typography>
                </Stack>
                {!preview.canConfirm || !preview.previewToken ? (
                  <HrNotice severity="warning">
                    No rows can be imported. Correct the file and upload it again.
                  </HrNotice>
                ) : (
                  preview.summary.replaceCount > 0 && (
                    <HrNotice severity="warning">
                      Confirming will overwrite the attendance records marked Replace.
                    </HrNotice>
                  )
                )}
                {error && (
                  <HrNotice severity="error">
                    {error.message}{' '}
                    {error.needsNewPreview
                      ? 'Check import history before uploading the file again.'
                      : 'Check import history if you are unsure whether the import was saved.'}
                  </HrNotice>
                )}
                <Box sx={{ minWidth: 0 }}>
                  <CustomizableTable
                    tableId="attendance-file-preview"
                    tableTitle="Attendance file rows"
                    columns={columns}
                    data={preview.rows.map((row) => ({
                      ...row,
                      id: String(row.rowNumber),
                      issues: [...row.errors, ...row.warnings],
                    }))}
                    rowsPerPage={10}
                    noDataText="No rows were found in this file."
                    variant="embedded"
                  />
                </Box>
              </Stack>
            </DialogScrollContent>
            <DialogActions>
              <Button
                type="button"
                variant="outlined"
                size="small"
                disabled={isConfirming}
                autoFocus
                startIcon={<Iconify icon={GlobalIcons.cancel} />}
                onClick={close}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="contained"
                size="small"
                loading={isConfirming}
                disabled={!preview.canConfirm || !preview.previewToken || error?.needsNewPreview}
                startIcon={<Iconify icon={GlobalIcons.submit} />}
                onClick={confirm}
              >
                Confirm import
              </Button>
            </DialogActions>
          </>
        )}
      </CustomDialog>
    </>
  );
}
