import dayjs from 'dayjs';
import { LoadingButton } from '@mui/lab';
import { alpha } from '@mui/material/styles';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import CustomSelect from 'src/components/custom-select';
import { EmptyContent } from 'src/components/empty-content';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import ShakingTextField from 'src/components/shaking-text-field';
import { DialogScrollContent } from 'src/components/customDialog';
import { Add, Send, Close as CloseIcon } from '@mui/icons-material';
import { AcademicDatePicker as DatePicker } from 'src/components/academic-date-picker';
import {
  Box,
  Grid,
  Card,
  Alert,
  Stack,
  Button,
  Divider,
  TextField,
  Typography,
  InputAdornment,
  LinearProgress,
} from '@mui/material';

import { reasonOptions } from './substitutionData';
import { useSubstitutionBoard } from './useSubstitutionBoard';
import { AffectedLecturePicker } from './components/AffectedLecturePicker';
import { viewDateFormat, getTeacherCoverageLabel } from './substitution-model';
import { TeacherFirstOriginFields } from './components/TeacherFirstOriginFields';
import { CreateSubstitutionModeTabs } from './components/CreateSubstitutionModeTabs';
import { SubstitutionCreationOverlay } from './components/SubstitutionCreationOverlay';
import { SubstitutionFormSection as SectionCard } from './components/SubstitutionFormSection';

export function SubstitutionEditor({ model }: { model: ReturnType<typeof useSubstitutionBoard> }) {
  const {
    createDialogOpen,
    cameFromAvailability,
    createSubmitType,
    setCreateSubmitType,
    substitutionForm,
    setSubstitutionForm,
    createOriginMode,
    createTeacherOrigin,
    employeeSearchTerm,
    setEmployeeSearchTerm,
    createUnsavedConfirmOpen,
    setCreateUnsavedConfirmOpen,
    createSubmitted,
    medium,
    currentYear,
    isCreateTeacherShiftFetching,
    createMetadata,
    isLecturesLoading,
    isFetchingLectures,
    createLectureResult,
    isCreateOriginRangeValid,
    isCreateAffectedLecturesLoading,
    isCreateAffectedLecturesFetching,
    isCreateAffectedLecturesError,
    createAffectedLectures,
    hasCreateLectureSelection,
    isCreateSuggestedTeachersLoading,
    isFetchingSuggestedTeachers,
    isCreatingSubstitution,
    isFetchingEmployeeOptions,
    isCreateDialogLoading,
    fetchAvailabilityTeacherOptions,
    academicStandards,
    selectedAcademicStandard,
    classSelectOptions,
    divisionSelectOptions,
    subjectSelectOptions,
    teacherSelectOptions,
    roomSelectOptions,
    lectureSelectOptions,
    suggestedTeacherRows,
    availableTeacherSelectOptions,
    addSubstituteCoverage,
    createFieldErrors,
    handleCreateSubstitution,
    handleCreateOriginModeChange,
    handleCreateTeacherOriginChange,
    handleCreateAffectedLectureSelect,
    handleCloseCreateDialog,
    handleDiscardCreateDialog,
  } = model;
  return (
    <>
      {' '}
      <SubstitutionCreationOverlay
        open={createDialogOpen}
        displayAsDrawer={cameFromAvailability}
        title="Create Substitution"
        titleInfo="Choose the affected lecture and an available substitute. Save a draft or assign and notify."
        onClose={handleCloseCreateDialog}
      >
        <DialogScrollContent>
          {isCreateDialogLoading && (
            <Box sx={{ width: '100%', mb: 2 }}>
              <LinearProgress />
            </Box>
          )}
          <Stack spacing={2}>
            <CreateSubstitutionModeTabs
              value={createOriginMode}
              onChange={handleCreateOriginModeChange}
            />
            {createOriginMode === 'teacher' ? (
              <SectionCard
                title="Unavailable Teacher & Affected Lectures"
                icon={GlobalIcons.assigned}
                description="Select the unavailable teacher and time window to find affected lectures."
              >
                <TeacherFirstOriginFields
                  value={createTeacherOrigin}
                  reasonOptions={reasonOptions}
                  minDate={currentYear?.startDate ? dayjs(currentYear.startDate) : undefined}
                  maxDate={currentYear?.endDate ? dayjs(currentYear.endDate) : undefined}
                  dateFormat={viewDateFormat}
                  loadingTeachers={isFetchingEmployeeOptions}
                  loadingShift={isCreateTeacherShiftFetching}
                  reasonError={createSubmitted && !!createFieldErrors.reason}
                  reasonHelperText={createSubmitted ? createFieldErrors.reason : ''}
                  fetchTeachers={fetchAvailabilityTeacherOptions}
                  onChange={handleCreateTeacherOriginChange}
                />
                <Grid size={{ xs: 12 }}>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    Affected lectures ({createAffectedLectures.length})
                  </Typography>
                  <AffectedLecturePicker
                    lectures={createAffectedLectures}
                    selectedLectureId={
                      substitutionForm.timetableSlotSubjectId || substitutionForm.period
                    }
                    hasTeacher={Boolean(
                      createTeacherOrigin.teacherId || createTeacherOrigin.teacherName
                    )}
                    hasAcademicMedium={Boolean(medium?.id)}
                    hasValidRange={isCreateOriginRangeValid}
                    invalidRangeMessage={
                      createTeacherOrigin.isFullDay
                        ? 'This teacher does not have a valid assigned shift. Assign a shift before selecting an affected lecture.'
                        : undefined
                    }
                    loading={isCreateAffectedLecturesLoading || isCreateAffectedLecturesFetching}
                    loadError={isCreateAffectedLecturesError}
                    onSelect={handleCreateAffectedLectureSelect}
                  />
                </Grid>
              </SectionCard>
            ) : (
              <SectionCard
                title="Lecture & Timetable Details"
                icon={GlobalIcons.calendar}
                description="Select the date, class, division and lecture slot for substitution."
              >
                <Grid size={{ xs: 12, md: 4 }}>
                  <ShakingTextField error={createSubmitted && !!createFieldErrors.date}>
                    <DatePicker
                      label="Date"
                      value={substitutionForm.date}
                      format={viewDateFormat}
                      disablePast
                      minDate={currentYear?.startDate ? dayjs(currentYear.startDate) : undefined}
                      maxDate={currentYear?.endDate ? dayjs(currentYear.endDate) : undefined}
                      onChange={(value) => {
                        setSubstitutionForm((current) => ({
                          ...current,
                          date: value,
                          timetableId: '',
                          timetableSlotId: '',
                          timetableSlotSubjectId: '',
                          period: '',
                          startTime: '',
                          endTime: '',
                          subjectId: '',
                          subjectName: '',
                          originalTeacherId: '',
                          originalTeacherName: '',
                          originalRoomId: '',
                          roomName: '',
                          substituteTeacherId: '',
                          substituteTeacherName: '',
                          selectedSubstitutes: [],
                        }));
                        setEmployeeSearchTerm('');
                      }}
                      slotProps={{
                        textField: {
                          size: 'small',
                          fullWidth: true,
                          error: createSubmitted && !!createFieldErrors.date,
                          helperText: createSubmitted ? createFieldErrors.date : '',
                          required: true,
                        },
                      }}
                    />
                  </ShakingTextField>
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <ShakingTextField error={createSubmitted && !!createFieldErrors.class}>
                    <CustomSelect
                      label="Class"
                      required
                      options={classSelectOptions}
                      value={substitutionForm.standardId || substitutionForm.className}
                      error={createSubmitted && !!createFieldErrors.class}
                      helperText={createSubmitted ? createFieldErrors.class : ''}
                      onChange={(value) => {
                        const selected =
                          academicStandards.find((item) => item.id === value) ||
                          createMetadata?.standards.find((item) => item.id === value);
                        setSubstitutionForm((current) => ({
                          ...current,
                          standardId: selected?.id || '',
                          className: selected?.name || (value as string),
                          divisionId: '',
                          divisionName: '',
                          timetableId: '',
                          timetableSlotId: '',
                          timetableSlotSubjectId: '',
                          period: '',
                          startTime: '',
                          endTime: '',
                          subjectId: '',
                          subjectName: '',
                          originalTeacherId: '',
                          originalTeacherName: '',
                          originalRoomId: '',
                          roomName: '',
                          substituteTeacherId: '',
                          substituteTeacherName: '',
                          selectedSubstitutes: [],
                        }));
                      }}
                    />
                  </ShakingTextField>
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <ShakingTextField error={createSubmitted && !!createFieldErrors.division}>
                    <CustomSelect
                      label="Division"
                      required
                      options={divisionSelectOptions}
                      value={substitutionForm.divisionId || substitutionForm.divisionName}
                      error={createSubmitted && !!createFieldErrors.division}
                      helperText={createSubmitted ? createFieldErrors.division : ''}
                      onChange={(value) => {
                        const selected =
                          selectedAcademicStandard?.divisions?.find((item) => item.id === value) ||
                          createMetadata?.divisions.find((item) => item.id === value);
                        setSubstitutionForm((current) => ({
                          ...current,
                          divisionId: selected?.id || '',
                          divisionName: selected?.name || (value as string),
                          timetableId: '',
                          timetableSlotId: '',
                          timetableSlotSubjectId: '',
                          period: '',
                          startTime: '',
                          endTime: '',
                          subjectId: '',
                          subjectName: '',
                          originalTeacherId: '',
                          originalTeacherName: '',
                          originalRoomId: '',
                          roomName: '',
                          substituteTeacherId: '',
                          substituteTeacherName: '',
                          selectedSubstitutes: [],
                        }));
                      }}
                      disabled={!substitutionForm.standardId}
                      noOptionsMessage={
                        substitutionForm.standardId ? 'No divisions found' : 'Select class first'
                      }
                    />
                  </ShakingTextField>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <ShakingTextField error={createSubmitted && !!createFieldErrors.slot}>
                    <CustomSelect
                      label="Lecture slot"
                      required
                      options={lectureSelectOptions}
                      value={substitutionForm.timetableSlotSubjectId || substitutionForm.period}
                      isLoading={isLecturesLoading || isFetchingLectures}
                      error={createSubmitted && !!createFieldErrors.slot}
                      helperText={createSubmitted ? createFieldErrors.slot : ''}
                      disabled={
                        !substitutionForm.date ||
                        !substitutionForm.standardId ||
                        !substitutionForm.divisionId
                      }
                      noOptionsMessage="No timetable or lecture slots are configured for the selected date, class and division"
                      onChange={(value) => {
                        const lecture = createLectureResult.find(
                          (item) => item.slotSubjectId === value
                        );
                        if (!lecture) return;

                        const assignedSubject = createMetadata?.subjects.find(
                          (item) =>
                            item.id === lecture.subjectId && item.standardId === lecture.standardId
                        );
                        setSubstitutionForm((current) => ({
                          ...current,
                          timetableId: lecture.timetableId,
                          timetableSlotId: lecture.timetableSlotId,
                          timetableSlotSubjectId: lecture.slotSubjectId,
                          period: lecture.period,
                          startTime: lecture.startTime,
                          endTime: lecture.endTime,
                          subjectId: lecture.subjectId,
                          subjectName: lecture.subjectName,
                          originalTeacherId:
                            lecture.originalTeacherId ||
                            assignedSubject?.primaryTeacherId ||
                            current.originalTeacherId,
                          originalTeacherName:
                            lecture.originalTeacherName ||
                            assignedSubject?.primaryTeacherName ||
                            current.originalTeacherName,
                          originalRoomId: lecture.originalRoomId || current.originalRoomId,
                          roomName: lecture.roomName || current.roomName,
                          assignedRoomId: lecture.originalRoomId || current.assignedRoomId,
                          assignedRoomName: lecture.roomName || current.assignedRoomName,
                          substituteTeacherId: '',
                          substituteTeacherName: '',
                          selectedSubstitutes: [],
                          standardId: lecture.standardId,
                          className: lecture.className,
                          divisionId: lecture.divisionId,
                          divisionName: lecture.divisionName,
                        }));
                      }}
                    />
                  </ShakingTextField>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <ShakingTextField error={createSubmitted && !!createFieldErrors.subject}>
                    <CustomSelect
                      label="Subject"
                      required
                      options={subjectSelectOptions}
                      value={substitutionForm.subjectId || substitutionForm.subjectName}
                      error={createSubmitted && !!createFieldErrors.subject}
                      helperText={createSubmitted ? createFieldErrors.subject : ''}
                      disabled={!substitutionForm.timetableSlotSubjectId}
                      onChange={(value) => {
                        const selected = createMetadata?.subjects.find(
                          (item) =>
                            item.id === value &&
                            (!substitutionForm.standardId ||
                              item.standardId === substitutionForm.standardId)
                        );
                        setSubstitutionForm((current) => ({
                          ...current,
                          subjectId: selected?.id || '',
                          subjectName: selected?.name || (value as string),
                          originalTeacherId:
                            selected?.primaryTeacherId || current.originalTeacherId,
                          originalTeacherName:
                            selected?.primaryTeacherName || current.originalTeacherName,
                          substituteTeacherId: '',
                          substituteTeacherName: '',
                          selectedSubstitutes: [],
                        }));
                      }}
                    />
                  </ShakingTextField>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <ShakingTextField error={createSubmitted && !!createFieldErrors.originalTeacher}>
                    <CustomSelect
                      label="Original teacher"
                      required
                      options={teacherSelectOptions}
                      value={
                        substitutionForm.originalTeacherId || substitutionForm.originalTeacherName
                      }
                      error={createSubmitted && !!createFieldErrors.originalTeacher}
                      helperText={createSubmitted ? createFieldErrors.originalTeacher : ''}
                      disabled={!substitutionForm.timetableSlotSubjectId}
                      onChange={(value) => {
                        const selected = createMetadata?.teachers.find((item) => item.id === value);
                        setSubstitutionForm((current) => ({
                          ...current,
                          originalTeacherId: selected?.id || '',
                          originalTeacherName: selected?.name || (value as string),
                        }));
                      }}
                    />
                  </ShakingTextField>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <ShakingTextField error={createSubmitted && !!createFieldErrors.originalRoom}>
                    <CustomSelect
                      label="Original room"
                      required
                      options={roomSelectOptions}
                      value={substitutionForm.originalRoomId || substitutionForm.roomName}
                      error={createSubmitted && !!createFieldErrors.originalRoom}
                      helperText={createSubmitted ? createFieldErrors.originalRoom : ''}
                      disabled={!substitutionForm.timetableSlotSubjectId}
                      onChange={(value) => {
                        const selected = createMetadata?.rooms.find((item) => item.id === value);
                        setSubstitutionForm((current) => ({
                          ...current,
                          originalRoomId: selected?.id || '',
                          roomName: selected?.name || (value as string),
                        }));
                      }}
                    />
                  </ShakingTextField>
                </Grid>
              </SectionCard>
            )}

            <SectionCard
              title="Substitute Assignment"
              icon={GlobalIcons.assigned}
              description="View free substitute teachers matching the slot criteria and assign coverage."
            >
              <Grid size={{ xs: 12 }}>
                <Card sx={{ p: 1.5, borderRadius: 1, bgcolor: 'background.neutral' }}>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    alignItems={{ xs: 'flex-start', sm: 'center' }}
                    justifyContent="space-between"
                    spacing={1.5}
                    sx={{ mb: 1.5 }}
                  >
                    <Typography variant="subtitle2">Available substitute employees</Typography>
                    <TextField
                      size="small"
                      placeholder="Search employee..."
                      value={employeeSearchTerm}
                      onChange={(e) => setEmployeeSearchTerm(e.target.value)}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <Iconify icon="eva:search-fill" sx={{ color: 'text.disabled' }} />
                          </InputAdornment>
                        ),
                      }}
                      sx={{
                        width: { xs: '100%', sm: 280 },
                        bgcolor: 'background.paper',
                        borderRadius: 1,
                      }}
                    />
                  </Stack>
                  <Scrollbar sx={{ maxHeight: 340, pr: 0.5 }}>
                    <Stack spacing={1}>
                      {!hasCreateLectureSelection && (
                        <Alert severity="info">
                          Select a configured lecture to load free employees.
                        </Alert>
                      )}
                      {hasCreateLectureSelection &&
                        !isCreateSuggestedTeachersLoading &&
                        !isFetchingSuggestedTeachers &&
                        suggestedTeacherRows.filter((teacher) =>
                          teacher.teacherName
                            .toLowerCase()
                            .includes(employeeSearchTerm.toLowerCase())
                        ).length === 0 && (
                          <EmptyContent
                            title={
                              employeeSearchTerm.trim()
                                ? 'No employees match this search'
                                : 'No employee is free for the selected slot'
                            }
                            description={
                              employeeSearchTerm.trim()
                                ? 'Try a different employee name.'
                                : 'Try split coverage or review timetable conflicts.'
                            }
                            sx={{ py: 2, height: 'auto' }}
                            slotProps={{ img: { maxWidth: 120 } }}
                          />
                        )}
                      {suggestedTeacherRows
                        .filter((teacher) =>
                          teacher.teacherName
                            .toLowerCase()
                            .includes(employeeSearchTerm.toLowerCase())
                        )
                        .map((teacher, index) => {
                          const isSelected = substitutionForm.selectedSubstitutes.some(
                            (item) => item.teacherId === teacher.teacherId
                          );
                          return (
                            <Box
                              key={teacher.teacherId}
                              sx={{
                                p: 1.25,
                                borderRadius: 1,
                                bgcolor: 'background.paper',
                                border: (theme) =>
                                  `1px solid ${isSelected ? theme.palette.primary.main : theme.palette.divider}`,
                              }}
                            >
                              <Stack
                                direction={{ xs: 'column', sm: 'row' }}
                                justifyContent="space-between"
                                alignItems={{ xs: 'flex-start', sm: 'center' }}
                                spacing={1}
                              >
                                <Stack direction="row" spacing={1.5} alignItems="center">
                                  <Box
                                    sx={{
                                      width: 30,
                                      height: 30,
                                      borderRadius: '50%',
                                      bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                                      color: 'primary.main',
                                      display: 'grid',
                                      placeItems: 'center',
                                      fontWeight: 700,
                                      fontSize: '0.75rem',
                                      flexShrink: 0,
                                    }}
                                  >
                                    #{index + 1}
                                  </Box>
                                  <Box>
                                    <Stack
                                      direction="row"
                                      spacing={1}
                                      alignItems="center"
                                      flexWrap="wrap"
                                    >
                                      <Typography variant="subtitle2" fontWeight={700}>
                                        {teacher.teacherName}
                                      </Typography>
                                      <Label
                                        color={
                                          teacher.score >= 80
                                            ? 'success'
                                            : teacher.score >= 60
                                              ? 'info'
                                              : 'warning'
                                        }
                                        variant="soft"
                                      >
                                        {teacher.score}% Match
                                      </Label>
                                      <Label
                                        color={teacher.isPartialCoverage ? 'warning' : 'success'}
                                        variant="soft"
                                      >
                                        {teacher.isPartialCoverage
                                          ? `Partial ${getTeacherCoverageLabel(teacher)}`
                                          : `Free ${getTeacherCoverageLabel(teacher)}`}
                                      </Label>
                                    </Stack>
                                    <Typography
                                      variant="caption"
                                      color={teacher.hasConflict ? 'error.main' : 'text.secondary'}
                                      sx={{ mt: 0.25, display: 'block' }}
                                    >
                                      {teacher.hasConflict
                                        ? teacher.conflictReason
                                        : teacher.recommendationReason}
                                    </Typography>
                                  </Box>
                                </Stack>
                                <Button
                                  size="small"
                                  variant={isSelected ? 'contained' : 'outlined'}
                                  color={isSelected ? 'error' : 'success'}
                                  startIcon={
                                    isSelected ? (
                                      <CloseIcon fontSize="small" />
                                    ) : (
                                      <Add fontSize="small" />
                                    )
                                  }
                                  disabled={
                                    !isSelected && teacher.conflictSeverity === 'Hard Block'
                                  }
                                  onClick={() => {
                                    setSubstitutionForm((current) => {
                                      const exists = current.selectedSubstitutes.some(
                                        (item) => item.teacherId === teacher.teacherId
                                      );
                                      if (exists) {
                                        return {
                                          ...current,
                                          selectedSubstitutes: current.selectedSubstitutes.filter(
                                            (item) => item.teacherId !== teacher.teacherId
                                          ),
                                          substituteTeacherId:
                                            current.substituteTeacherId === teacher.teacherId
                                              ? ''
                                              : current.substituteTeacherId,
                                          substituteTeacherName:
                                            current.substituteTeacherId === teacher.teacherId
                                              ? ''
                                              : current.substituteTeacherName,
                                        };
                                      }
                                      return {
                                        ...current,
                                        substituteTeacherId:
                                          current.selectedSubstitutes.length === 0
                                            ? teacher.teacherId
                                            : current.substituteTeacherId,
                                        substituteTeacherName:
                                          current.selectedSubstitutes.length === 0
                                            ? teacher.teacherName
                                            : current.substituteTeacherName,
                                        selectedSubstitutes: [
                                          ...current.selectedSubstitutes,
                                          {
                                            teacherId: teacher.teacherId,
                                            teacherName: teacher.teacherName,
                                            startTime: teacher.coverageStartTime || '',
                                            endTime: teacher.coverageEndTime || '',
                                            score: teacher.score,
                                            isPartialCoverage: teacher.isPartialCoverage || false,
                                          },
                                        ],
                                      };
                                    });
                                  }}
                                >
                                  {isSelected ? 'Remove' : 'Add'}
                                </Button>
                              </Stack>
                            </Box>
                          );
                        })}
                    </Stack>
                  </Scrollbar>
                </Card>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <ShakingTextField
                  error={
                    createSubmitted &&
                    createSubmitType === 'assign' &&
                    !!createFieldErrors.substituteTeacher
                  }
                >
                  <CustomSelect
                    label="Substitute teacher"
                    required
                    options={availableTeacherSelectOptions}
                    value={
                      substitutionForm.substituteTeacherId || substitutionForm.substituteTeacherName
                    }
                    error={
                      createSubmitted &&
                      createSubmitType === 'assign' &&
                      !!createFieldErrors.substituteTeacher
                    }
                    helperText={
                      createSubmitted && createSubmitType === 'assign'
                        ? createFieldErrors.substituteTeacher
                        : ''
                    }
                    disabled={!hasCreateLectureSelection}
                    noOptionsMessage="No free employees found for this slot"
                    onChange={(value) => {
                      const selected = suggestedTeacherRows.find(
                        (item) => item.teacherId === value
                      );
                      if (selected) addSubstituteCoverage(selected);
                    }}
                  />
                </ShakingTextField>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <CustomSelect
                  label="Assigned room"
                  options={[{ value: '', label: 'Keep original room' }, ...roomSelectOptions]}
                  value={substitutionForm.assignedRoomId || ''}
                  onChange={(value) => {
                    const selected = createMetadata?.rooms.find((item) => item.id === value);
                    setSubstitutionForm((current) => ({
                      ...current,
                      assignedRoomId: selected?.id || '',
                      assignedRoomName: selected?.name || '',
                    }));
                  }}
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
            onClick={handleCloseCreateDialog}
          >
            Cancel
          </Button>
          <LoadingButton
            size="small"
            variant="contained"
            startIcon={<Send />}
            loading={isCreatingSubstitution && createSubmitType === 'assign'}
            disabled={isCreatingSubstitution}
            onClick={() => {
              setCreateSubmitType('assign');
              handleCreateSubstitution();
            }}
          >
            Assign & Notify
          </LoadingButton>
        </Stack>
      </SubstitutionCreationOverlay>
      <ConfirmDialog
        open={createUnsavedConfirmOpen}
        onClose={() => setCreateUnsavedConfirmOpen(false)}
        sx={cameFromAvailability ? { zIndex: (theme) => theme.zIndex.modal + 2 } : undefined}
        icon="warning"
        title="Unsaved Changes"
        content="You have unsaved substitution details. Closing now will discard them. Do you want to continue?"
        action={
          <Button
            size="small"
            variant="contained"
            color="warning"
            startIcon={<Iconify icon="solar:trash-bin-trash-bold" width={16} />}
            onClick={handleDiscardCreateDialog}
          >
            Discard and Close
          </Button>
        }
      />
    </>
  );
}
