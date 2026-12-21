import type { Dispatch, SetStateAction } from 'react';

import dayjs from 'dayjs';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import ShakingTextField from 'src/components/shaking-text-field';
import { TimePicker, renderTimeViewClock } from '@mui/x-date-pickers';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  Box,
  Stack,
  Button,
  Select,
  MenuItem,
  TextField,
  InputLabel,
  Typography,
  FormControl,
  DialogActions,
} from '@mui/material';

import { usesAttendanceAdjustmentTimes, usesExplicitAttendanceAdjustments } from './adjustment-state';
import {
  STATUS_OPTIONS,
  type RegisterStatus,
  type PunchOperation,
  type AttendanceDraft,
  type AttendanceRegisterRow,
} from './attendance-register-model';

import type { AttendanceDraftErrors } from './adjustment-state';

type Props = {
  open: boolean;
  isBulk: boolean;
  editableCount: number;
  blockedSelectedCount: number;
  savingAdjustment: boolean;
  adjustmentRetryBlocked: boolean;
  remarksOnly: boolean;
  adjustmentRows: AttendanceRegisterRow[];
  adjustmentError: string | null;
  draft: AttendanceDraft;
  draftErrors: AttendanceDraftErrors;
  setDraft: Dispatch<SetStateAction<AttendanceDraft>>;
  setDraftErrors: Dispatch<SetStateAction<AttendanceDraftErrors>>;
  onClose: () => void;
  onSave: () => void;
};

export function AttendanceAdjustmentDialog({
  open,
  isBulk,
  editableCount,
  blockedSelectedCount,
  savingAdjustment,
  adjustmentRetryBlocked,
  remarksOnly,
  adjustmentRows,
  adjustmentError,
  draft,
  draftErrors,
  setDraft,
  setDraftErrors,
  onClose,
  onSave,
}: Props) {
  const showAdjustmentTimes = !remarksOnly && usesAttendanceAdjustmentTimes(adjustmentRows);
  const explicitEdits = usesExplicitAttendanceAdjustments(draft, adjustmentRows);
  return (
    <CustomDialog
      open={open}
      handleClose={onClose}
      title={
        <Box display="flex" flexDirection="row" gap={1} alignItems="center">
          <Typography variant="h5">
            {isBulk ? 'Bulk Adjust Attendance' : 'Adjust Attendance'}
          </Typography>
          <CustomTooltip
            arrow
            placement="right"
            sx={{ textAlign: 'justify' }}
            title={
              isBulk
                ? 'Update status, in/out time, remarks, and reason for all selected editable attendance days in one step. Locked rows are skipped automatically.'
                : 'Update status, in/out time, remarks, and reason for this attendance day. Changes are applied only when the day is editable.'
            }
          >
            <Iconify icon="lucide:info" sx={{ cursor: 'pointer' }} color="info.main" />
          </CustomTooltip>
        </Box>
      }
      maxWidth="sm"
    >
      <DialogScrollContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            {remarksOnly
              ? 'You can update remarks while the approved half-day leave has no recorded hours.'
              : isBulk
              ? 'Apply one adjustment across selected editable days. Any locked day remains unchanged.'
              : 'Use this form to correct attendance details for the selected day.'}
          </Typography>
          {isBulk && (
            <Typography variant="body2" color="text.secondary">
              {editableCount} editable selected, {blockedSelectedCount} locked selected.
            </Typography>
          )}
          <ShakingTextField error={false}>
            <FormControl size="small" fullWidth>
              <InputLabel>Status</InputLabel>
              <Select
                label="Status"
                disabled={savingAdjustment || remarksOnly}
                value={draft.status}
                onChange={(event) => {
                  const nextStatus = event.target.value as RegisterStatus;
                  setDraft((prev) => ({
                    ...prev,
                    status: nextStatus,
                    ...(nextStatus === 'FullDayLeave' && (!isBulk || !explicitEdits) ? {
                      inTime: '', outTime: '',
                      ...(explicitEdits && { inPunchOperation: 'clear', outPunchOperation: 'clear' }),
                    } : {}),
                  }));
                  setDraftErrors((prev) => ({
                    ...prev,
                    inTime: '',
                    outTime: '',
                  }));
                }}
              >
                {STATUS_OPTIONS.map((item) => (
                  <MenuItem key={item.value} value={item.value}>
                    {item.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </ShakingTextField>
          {!showAdjustmentTimes && (
            <Typography variant="body2" color="text.secondary">
              Status-only attendance does not record in or out times.
            </Typography>
          )}
          {isBulk &&
            showAdjustmentTimes &&
            adjustmentRows.some((row) => row.canEdit && row.captureMode === 'manual_status') && (
              <Typography variant="body2" color="text.secondary">
                Times apply only to selected days with time-based attendance. Status-only days keep
                no punch times.
              </Typography>
            )}
          {showAdjustmentTimes && explicitEdits && (
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              {(['inTime', 'outTime'] as const).map((field) => {
                const operation = field === 'inTime' ? 'inPunchOperation' : 'outPunchOperation';
                const label = field === 'inTime' ? 'In punch' : 'Out punch';
                return (
                  <Stack spacing={1} key={field} sx={{ flex: 1 }}>
                    <TextField
                      select fullWidth size="small" label={label} value={draft[operation] ?? 'keep'}
                      disabled={savingAdjustment}
                      onChange={(event) => setDraft((previous) => ({ ...previous, [operation]: event.target.value as PunchOperation }))}
                    >
                      <MenuItem value="keep">Keep saved punch</MenuItem>
                      <MenuItem value="replace">Replace punch</MenuItem>
                      <MenuItem value="clear">Clear punch</MenuItem>
                    </TextField>
                    {draft[operation] === 'replace' && (
                      <TextField
                        size="small" label={`${label} school time`} value={draft[field]} placeholder="HH:mm:ss"
                        disabled={savingAdjustment} error={Boolean(draftErrors[field])} helperText={draftErrors[field]}
                        onChange={(event) => setDraft((previous) => ({ ...previous, [field]: event.target.value }))}
                      />
                    )}
                  </Stack>
                );
              })}
            </Stack>
          )}
          {showAdjustmentTimes && !explicitEdits && (
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              {(['inTime', 'outTime'] as const).map((field) => (
                <ShakingTextField key={field} error={Boolean(draftErrors[field])}>
                  <TimePicker
                    label={field === 'inTime' ? 'In time' : 'Out time'}
                    disabled={savingAdjustment}
                    value={draft[field] ? dayjs(`2000-01-01T${draft[field]}`) : null}
                    onChange={(newValue) => {
                      setDraft((prev) => ({
                        ...prev,
                        [field]: newValue && newValue.isValid() ? newValue.format('HH:mm') : '',
                      }));
                      if (draftErrors[field]) {
                        setDraftErrors((prev) => ({ ...prev, [field]: '' }));
                      }
                    }}
                    format="HH:mm"
                    ampm={false}
                    viewRenderers={{
                      hours: renderTimeViewClock,
                      minutes: renderTimeViewClock,
                      seconds: renderTimeViewClock,
                    }}
                    slotProps={{
                      textField: {
                        size: 'small',
                        fullWidth: true,
                        error: Boolean(draftErrors[field]),
                        helperText: draftErrors[field],
                      },
                    }}
                  />
                </ShakingTextField>
              ))}
            </Stack>
          )}
          <ShakingTextField error={Boolean(draftErrors.remarks)}>
            <TextField
              size="small"
              label="Remarks"
              disabled={savingAdjustment}
              multiline
              minRows={2}
              value={draft.remarks}
              onChange={(event) => {
                setDraft((prev) => ({ ...prev, remarks: event.target.value }));
                if (draftErrors.remarks) {
                  setDraftErrors((prev) => ({ ...prev, remarks: '' }));
                }
              }}
              fullWidth
              error={Boolean(draftErrors.remarks)}
              helperText={draftErrors.remarks}
            />
          </ShakingTextField>
          <ShakingTextField error={Boolean(draftErrors.reason)}>
            <TextField
              size="small"
              label="Reason"
              disabled={savingAdjustment}
              value={draft.reason}
              fullWidth
              onChange={(event) => {
                setDraft((prev) => ({ ...prev, reason: event.target.value }));
                if (draftErrors.reason) {
                  setDraftErrors((prev) => ({ ...prev, reason: '' }));
                }
              }}
              error={Boolean(draftErrors.reason)}
              helperText={draftErrors.reason}
            />
          </ShakingTextField>
          {adjustmentError && (
            <Typography
              role="alert"
              variant="body2"
              color="error.main"
              sx={{ whiteSpace: 'pre-line' }}
            >
              {adjustmentError}
            </Typography>
          )}
        </Stack>
      </DialogScrollContent>
      <DialogActions>
        <Button
          onClick={onClose}
          disabled={savingAdjustment}
          size="small"
          variant="outlined"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          size="small"
          startIcon={<Iconify icon={GlobalIcons.submit} />}
          disabled={savingAdjustment || adjustmentRetryBlocked}
          onClick={onSave}
        >
          Save
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
