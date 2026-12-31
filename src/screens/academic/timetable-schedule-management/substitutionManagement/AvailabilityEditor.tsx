import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import { LoadingButton } from '@mui/lab';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Add, Send } from '@mui/icons-material';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { EmptyContent } from 'src/components/empty-content';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import ShakingTextField from 'src/components/shaking-text-field';
import { TimePicker, renderTimeViewClock } from '@mui/x-date-pickers';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { AcademicDatePicker as DatePicker } from 'src/components/academic-date-picker';
import {
  Box,
  Grid,
  Chip,
  Alert,
  Stack,
  Switch,
  Button,
  Divider,
  Skeleton,
  TextField,
  Typography,
  FormControlLabel,
} from '@mui/material';

import { useSubstitutionBoard } from './useSubstitutionBoard';
import { viewDateFormat, type EmployeeOption } from './substitution-model';
import { sourceTypeOptions, availabilityStatusOptions } from './substitutionData';
import { SubstitutionFormSection as SectionCard } from './components/SubstitutionFormSection';

export function AvailabilityEditor({ model }: { model: ReturnType<typeof useSubstitutionBoard> }) {
  const {
    availabilityDialogOpen,
    availabilityForm,
    setAvailabilityForm,
    hasAvailabilityTeacherShift,
    availabilityStartTimeStr,
    availabilityEndTimeStr,
    getTeacherAvailabilityConflict,
    unavailableTeacherCount,
    availabilityUnsavedConfirmOpen,
    setAvailabilityUnsavedConfirmOpen,
    availabilitySubmitted,
    currentYear,
    isAffectedLecturesLoading,
    isAffectedLecturesFetching,
    isCreatingAvailability,
    fetchAvailabilityTeacherOptions,
    affectedLectures,
    openSubstitutionForLecture,
    availabilityFieldErrors,
    handleMarkUnavailable,
    handleCloseAvailabilityDialog,
    handleDiscardAvailabilityDialog,
  } = model;
  return (
    <>
      {' '}
      <CustomDialog
        open={availabilityDialogOpen}
        title="Mark Teacher Unavailable"
        titleInfo="Choose the teacher and unavailable period. Affected lectures require substitution assignment."
        maxWidth="md"
        handleClose={handleCloseAvailabilityDialog}
      >
        <DialogScrollContent>
          <Stack spacing={2}>
            <SectionCard
              title="Teacher & Schedule Details"
              icon={GlobalIcons.calendar}
              description="Select the teacher and unavailable date and time window."
            >
              <Grid size={{ xs: 12, md: 6 }}>
                <ShakingTextField
                  error={availabilitySubmitted && !!availabilityFieldErrors.teacherName}
                >
                  <PaginatedSearchSelect<EmployeeOption>
                    label="Teacher"
                    required
                    fetchOptions={fetchAvailabilityTeacherOptions}
                    value={
                      availabilityForm.teacherId
                        ? {
                            id: availabilityForm.teacherId,
                            label: availabilityForm.teacherName,
                            departmentName: availabilityForm.departmentName,
                          }
                        : null
                    }
                    onChange={(_, value) =>
                      setAvailabilityForm((current) => ({
                        ...current,
                        teacherId: value?.id || '',
                        teacherName: value?.label || '',
                        departmentName: value?.departmentName || '',
                        shiftStartTime: value?.shiftStartTime || '',
                        shiftEndTime: value?.shiftEndTime || '',
                      }))
                    }
                    getOptionLabel={(option) => option?.label || ''}
                    isOptionEqualToValue={(option, value) => option?.id === value?.id}
                    getOptionDisabled={(option) => Boolean(getTeacherAvailabilityConflict(option))}
                    renderOption={(optionProps, option) => {
                      const conflict = getTeacherAvailabilityConflict(option);
                      return (
                        <li {...optionProps}>
                          <Stack
                            direction="row"
                            alignItems="center"
                            justifyContent="space-between"
                            spacing={1}
                            sx={{ width: '100%' }}
                          >
                            <Typography variant="body2">{option.label}</Typography>
                            {conflict && (
                              <Chip
                                size="small"
                                color="warning"
                                variant="outlined"
                                label={`Unavailable ${conflict.startTime}-${conflict.endTime}`}
                              />
                            )}
                          </Stack>
                        </li>
                      );
                    }}
                    minChars={0}
                    debounceMs={1500}
                    size="small"
                    fullWidth
                    error={availabilitySubmitted && !!availabilityFieldErrors.teacherName}
                    helperText={
                      availabilitySubmitted
                        ? availabilityFieldErrors.teacherName
                        : unavailableTeacherCount > 0
                          ? `${unavailableTeacherCount} employee(s) already unavailable during this time. They are disabled.`
                          : ''
                    }
                  />
                </ShakingTextField>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <ShakingTextField
                  error={availabilitySubmitted && !!availabilityFieldErrors.availabilityDate}
                >
                  <DatePicker
                    label="Date"
                    value={availabilityForm.availabilityDate}
                    format={viewDateFormat}
                    disablePast
                    minDate={currentYear?.startDate ? dayjs(currentYear.startDate) : undefined}
                    maxDate={currentYear?.endDate ? dayjs(currentYear.endDate) : undefined}
                    onChange={(value) =>
                      setAvailabilityForm((current) => ({ ...current, availabilityDate: value }))
                    }
                    slotProps={{
                      textField: {
                        size: 'small',
                        fullWidth: true,
                        error: availabilitySubmitted && !!availabilityFieldErrors.availabilityDate,
                        required: true,
                        helperText: availabilitySubmitted
                          ? availabilityFieldErrors.availabilityDate
                          : '',
                      },
                    }}
                  />
                </ShakingTextField>
              </Grid>
              <Grid size={{ xs: 12 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={availabilityForm.isFullDay}
                      onChange={(event) =>
                        setAvailabilityForm((current) => ({
                          ...current,
                          isFullDay: event.target.checked,
                        }))
                      }
                    />
                  }
                  label="Full day unavailability"
                />
                {availabilityForm.isFullDay &&
                  availabilityForm.teacherId &&
                  !hasAvailabilityTeacherShift && (
                    <Alert severity="info" sx={{ mt: 1 }}>
                      This teacher has no assigned shift. The full calendar day will be used.
                    </Alert>
                  )}
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <ShakingTextField
                  error={
                    availabilitySubmitted &&
                    !availabilityForm.isFullDay &&
                    !!availabilityFieldErrors.time
                  }
                >
                  <TimePicker
                    label="Start time"
                    value={
                      availabilityForm.isFullDay
                        ? availabilityStartTimeStr
                          ? dayjs(`2000-01-01T${availabilityStartTimeStr}`)
                          : null
                        : availabilityForm.startTime
                          ? dayjs(`2000-01-01T${availabilityForm.startTime}`)
                          : null
                    }
                    disabled={availabilityForm.isFullDay}
                    onChange={(newValue: Dayjs | null) => {
                      setAvailabilityForm((current) => ({
                        ...current,
                        startTime: newValue && newValue.isValid() ? newValue.format('HH:mm') : '',
                      }));
                    }}
                    viewRenderers={{
                      hours: renderTimeViewClock,
                      minutes: renderTimeViewClock,
                    }}
                    slotProps={{
                      textField: {
                        size: 'small',
                        fullWidth: true,
                        error:
                          availabilitySubmitted &&
                          !availabilityForm.isFullDay &&
                          !!availabilityFieldErrors.time,
                        helperText:
                          availabilitySubmitted && !availabilityForm.isFullDay
                            ? availabilityFieldErrors.time
                            : '',
                        required: true,
                      },
                    }}
                  />
                </ShakingTextField>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <ShakingTextField
                  error={
                    availabilitySubmitted &&
                    !availabilityForm.isFullDay &&
                    !!availabilityFieldErrors.time
                  }
                >
                  <TimePicker
                    label="End time"
                    value={
                      availabilityForm.isFullDay
                        ? availabilityEndTimeStr
                          ? dayjs(`2000-01-01T${availabilityEndTimeStr}`)
                          : null
                        : availabilityForm.endTime
                          ? dayjs(`2000-01-01T${availabilityForm.endTime}`)
                          : null
                    }
                    disabled={availabilityForm.isFullDay}
                    onChange={(newValue: Dayjs | null) => {
                      setAvailabilityForm((current) => ({
                        ...current,
                        endTime: newValue && newValue.isValid() ? newValue.format('HH:mm') : '',
                      }));
                    }}
                    viewRenderers={{
                      hours: renderTimeViewClock,
                      minutes: renderTimeViewClock,
                    }}
                    slotProps={{
                      textField: {
                        size: 'small',
                        fullWidth: true,
                        error:
                          availabilitySubmitted &&
                          !availabilityForm.isFullDay &&
                          !!availabilityFieldErrors.time,
                        helperText:
                          availabilitySubmitted && !availabilityForm.isFullDay
                            ? availabilityFieldErrors.time
                            : '',
                        required: true,
                      },
                    }}
                  />
                </ShakingTextField>
              </Grid>
            </SectionCard>

            <SectionCard
              title={
                isAffectedLecturesLoading || isAffectedLecturesFetching
                  ? 'Affected Lectures'
                  : !availabilityForm.teacherId && !availabilityForm.teacherName
                    ? 'Affected Lectures'
                    : `Affected Lectures (${affectedLectures.length})`
              }
              icon={GlobalIcons.notebook}
              description="Lectures affected by teacher unavailability for the selected date and period."
            >
              <Grid size={{ xs: 12 }}>
                {isAffectedLecturesLoading || isAffectedLecturesFetching ? (
                  <Stack spacing={1}>
                    {[1, 2, 3].map((index) => (
                      <Box
                        key={index}
                        sx={{
                          p: 1.5,
                          borderRadius: 1,
                          bgcolor: 'background.paper',
                          border: (theme) => `1px solid ${theme.palette.divider}`,
                        }}
                      >
                        <Stack
                          direction={{ xs: 'column', sm: 'row' }}
                          justifyContent="space-between"
                          alignItems={{ xs: 'flex-start', sm: 'center' }}
                          spacing={1}
                        >
                          <Box sx={{ width: '60%' }}>
                            <Stack direction="row" spacing={1} alignItems="center">
                              <Skeleton variant="text" width={140} height={24} />
                              <Skeleton variant="rounded" width={80} height={22} />
                              <Skeleton variant="rounded" width={70} height={22} />
                            </Stack>
                            <Skeleton variant="text" width={240} height={18} sx={{ mt: 0.5 }} />
                          </Box>
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Skeleton variant="rounded" width={110} height={24} />
                            <Skeleton variant="rounded" width={130} height={32} />
                          </Stack>
                        </Stack>
                      </Box>
                    ))}
                  </Stack>
                ) : !availabilityForm.teacherId && !availabilityForm.teacherName ? (
                  <Alert severity="info">Please select a teacher to view affected lectures.</Alert>
                ) : affectedLectures.length === 0 ? (
                  <EmptyContent
                    title="No affected lectures found for the selected teacher and time range."
                    sx={{ py: 2, height: 'auto' }}
                    slotProps={{ img: { maxWidth: 120 } }}
                  />
                ) : (
                  <Stack spacing={1}>
                    {affectedLectures.map((lecture) => (
                      <Box
                        key={lecture.id}
                        sx={{
                          p: 1.5,
                          borderRadius: 1,
                          bgcolor: 'background.paper',
                          border: (theme) => `1px solid ${theme.palette.divider}`,
                        }}
                      >
                        <Stack
                          direction={{ xs: 'column', sm: 'row' }}
                          justifyContent="space-between"
                          alignItems={{ xs: 'flex-start', sm: 'center' }}
                          spacing={1}
                        >
                          <Box>
                            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                              <Typography variant="subtitle2" fontWeight={700}>
                                {lecture.period} (
                                {lecture.time || `${lecture.startTime}-${lecture.endTime}`})
                              </Typography>
                              <Chip
                                size="small"
                                label={`Class ${lecture.className}-${lecture.divisionName}`}
                                color="primary"
                                variant="soft"
                              />
                              <Chip
                                size="small"
                                label={lecture.subjectName}
                                color="info"
                                variant="soft"
                              />
                            </Stack>
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{ mt: 0.5, display: 'block' }}
                            >
                              Room: {lecture.roomName || 'Not assigned'} • Original Teacher:{' '}
                              {lecture.teacherName}
                            </Typography>
                          </Box>
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Label
                              color={
                                lecture.canCreateSubstitution !== false ? 'warning' : 'success'
                              }
                              variant="soft"
                            >
                              {lecture.canCreateSubstitution !== false
                                ? 'Needs Substitution'
                                : 'Substitution Exists'}
                            </Label>
                            {lecture.canCreateSubstitution !== false && (
                              <Button
                                size="small"
                                variant="outlined"
                                startIcon={<Add fontSize="small" />}
                                onClick={() =>
                                  openSubstitutionForLecture(lecture, {
                                    availabilityDate: availabilityForm.availabilityDate || dayjs(),
                                    teacherId: availabilityForm.teacherId,
                                    teacherName: availabilityForm.teacherName,
                                    departmentName: availabilityForm.departmentName,
                                    reason: availabilityForm.reason || 'Teacher Unavailable',
                                    remarks: availabilityForm.remarks,
                                    sourceType: availabilityForm.sourceType,
                                    isFullDay: availabilityForm.isFullDay,
                                    availabilityStartTime: availabilityForm.startTime,
                                    availabilityEndTime: availabilityForm.endTime,
                                    openAsDrawer: true,
                                  })
                                }
                              >
                                Create Substitution
                              </Button>
                            )}
                          </Stack>
                        </Stack>
                      </Box>
                    ))}
                  </Stack>
                )}
              </Grid>
            </SectionCard>

            <SectionCard
              title="Status & Automation Settings"
              icon={GlobalIcons.clock}
              description="Configure unavailability status, its source and notification preferences."
            >
              <Grid size={{ xs: 12, md: 6 }}>
                <ShakingTextField>
                  <CustomSelect
                    label="Availability status"
                    required
                    options={availabilityStatusOptions}
                    value={availabilityForm.availabilityStatus}
                    onChange={(value) =>
                      setAvailabilityForm((current) => ({
                        ...current,
                        availabilityStatus: value as string,
                      }))
                    }
                  />
                </ShakingTextField>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <CustomSelect
                  label="Source"
                  options={sourceTypeOptions}
                  value={availabilityForm.sourceType}
                  onChange={(value) =>
                    setAvailabilityForm((current) => ({
                      ...current,
                      sourceType: value as string,
                    }))
                  }
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={availabilityForm.notifyLeadership}
                        onChange={(event) =>
                          setAvailabilityForm((current) => ({
                            ...current,
                            notifyLeadership: event.target.checked,
                          }))
                        }
                      />
                    }
                    label="Notify admin/principal"
                  />
                </Stack>
              </Grid>
            </SectionCard>

            <SectionCard
              title="Reason & Additional Notes"
              icon={GlobalIcons.documentIcon}
              description="Provide the required reason and any attachment name or additional remarks."
            >
              <Grid size={{ xs: 12, md: 6 }}>
                <ShakingTextField error={availabilitySubmitted && !!availabilityFieldErrors.reason}>
                  <TextField
                    size="small"
                    label="Reason"
                    required
                    value={availabilityForm.reason}
                    onChange={(event) =>
                      setAvailabilityForm((current) => ({
                        ...current,
                        reason: event.target.value,
                      }))
                    }
                    error={availabilitySubmitted && !!availabilityFieldErrors.reason}
                    helperText={availabilitySubmitted ? availabilityFieldErrors.reason : ''}
                    fullWidth
                  />
                </ShakingTextField>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  size="small"
                  label="Attachment file name"
                  value={availabilityForm.attachmentName}
                  onChange={(event) =>
                    setAvailabilityForm((current) => ({
                      ...current,
                      attachmentName: event.target.value,
                    }))
                  }
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  size="small"
                  label="Remarks"
                  value={availabilityForm.remarks}
                  onChange={(event) =>
                    setAvailabilityForm((current) => ({
                      ...current,
                      remarks: event.target.value,
                    }))
                  }
                  fullWidth
                  multiline
                  minRows={3}
                />
              </Grid>
            </SectionCard>
          </Stack>
        </DialogScrollContent>
        <Divider />
        <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ p: 2 }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            onClick={handleCloseAvailabilityDialog}
          >
            Cancel
          </Button>
          <LoadingButton
            size="small"
            variant="contained"
            startIcon={<Send />}
            loading={isCreatingAvailability}
            onClick={handleMarkUnavailable}
          >
            Save and Notify
          </LoadingButton>
        </Stack>
      </CustomDialog>
      <ConfirmDialog
        open={availabilityUnsavedConfirmOpen}
        onClose={() => setAvailabilityUnsavedConfirmOpen(false)}
        icon="warning"
        title="Unsaved Changes"
        content="You have unsaved teacher unavailability details. Closing now will discard them. Do you want to continue?"
        action={
          <Button
            size="small"
            variant="contained"
            color="warning"
            startIcon={<Iconify icon="solar:trash-bin-trash-bold" width={16} />}
            onClick={handleDiscardAvailabilityDialog}
          >
            Discard and Close
          </Button>
        }
      />
    </>
  );
}
