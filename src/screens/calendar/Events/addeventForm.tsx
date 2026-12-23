'use client';

import type { RootState } from 'src/redux/store';

import dayjs from 'dayjs';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Editor } from 'src/components/editor';
import { useTheme } from '@mui/material/styles';
import React, { useMemo, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { Scrollbar } from 'src/components/scrollbar';
import CustomDialog from 'src/components/customDialog';
import CheckBoxIcon from '@mui/icons-material/CheckBox';
import CustomSelect from 'src/components/custom-select';
import FileUploader from 'src/components/custom-upload';
import { shikshaMitraToast } from 'src/components/toast';
import ShakingTextField from 'src/components/shaking-text-field';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { getAuthSessionCacheRevision } from 'src/redux/session-cache';
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import { DatePicker, DateTimePicker, MobileTimePicker } from '@mui/x-date-pickers';
import { useGetEventTypeOptionsQuery } from 'src/redux/calendar/events/eventTypeApi';
import { useGetGroupsQuery } from 'src/redux/calendar/GroupManagement/groupManagementApi';
import { SectionCard } from 'src/screens/hr/employee/employee-form-fields/InformationFields';
import {
  useGetEventByIdQuery,
  useCreateEventMutation,
  useUpdateEventMutation,
  useUploadEventPosterMutation,
} from 'src/redux/calendar/events/eventApi';
import {
  Box,
  Grid,
  Chip,
  Alert,
  Button,
  Switch,
  Skeleton,
  Checkbox,
  TextField,
  Autocomplete,
  DialogActions,
  FormHelperText,
  FormControlLabel,
} from '@mui/material';

import RecurringScheduleForm from './components/RecurringScheduleForm';
import { getRecurrenceSummary } from './components/getReccuringMessage';
import { getEventInitialValues } from './components/getEventInitialValues';
import { eventAnnouncementValidationSchema } from './components/getValidationEventSchema';
import { buildEventPayload, resolveMeetingEventType } from './components/buildEventPayload';

import type { IAddEventProps, EventTypeOption } from './type';

const AddEvent: React.FC<IAddEventProps> = ({ initialValues = null, onClose, isEdit = false }) => {
  const theme = useTheme();
  const [uploadPoster] = useUploadEventPosterMutation();
  const { currentYear } = useSelector((state: RootState) => state.globalState);

  const { data: groupData, isLoading: isGroupDataLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetGroupsQuery,
    params: { academicYearId: currentYear?.id, includeDetails: true },
    options: { skip: !currentYear?.id },
  });
  const { data: eventData, isFetching: loadingEvent, refetch: retryEvent } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetEventByIdQuery,
    params: { id: initialValues?.id || '' },
    options: { skip: !isEdit || !initialValues?.id },
  });
  const {
    data: eventTypeData,
    isLoading: isEventTypeDataLoading,
    isFetching: isEventTypeDataFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetEventTypeOptionsQuery,
    params: { activeOnly: true },
  });
  const [createEvent, { isLoading: addEventTypeLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useCreateEventMutation,
    params: { academicYearId: currentYear?.id },
  });

  const [updateEvent, { isLoading: updateEventTypeLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateEventMutation,
  });

  const openRecurringDialog = useBoolean();
  const [pendingFrequency, setPendingFrequency] = useState('');
  const typeOptions: EventTypeOption[] = eventTypeData?.items ?? [];
  const defaultType = isEdit
    ? undefined
    : (typeOptions.find((option) => option.isDefault && !option.isMeeting) ??
      typeOptions.find((option) => option.isDefault));
  const savedType = isEdit ? eventData?.eventType : undefined;
  const selectableTypes =
    savedType?.id && !typeOptions.some((option) => option.id === savedType.id)
      ? [...typeOptions, savedType]
      : typeOptions;
  const formikInitialValues = useMemo(
    () => getEventInitialValues(eventData, currentYear, defaultType),
    [eventData, currentYear, defaultType]
  );
  const formik = useFormik({
    initialValues: formikInitialValues,
    validationSchema: eventAnnouncementValidationSchema(currentYear),
    enableReinitialize: true,
    onSubmit: async (values) => {
      if (!currentYear?.id) {
        shikshaMitraToast.error({
          message: 'Please select an academic year before saving event',
        });
        return;
      }

      try {
        const revision = getAuthSessionCacheRevision();
        let { attachment } = values;
        if (attachment instanceof File) {
          const url = await uploadPoster(attachment).unwrap();
          if (revision !== getAuthSessionCacheRevision()) return;
          attachment = { name: attachment.name, url };
          // Retry an event write using the successful upload, without posting its bytes twice.
          await formik.setFieldValue('attachment', attachment, false);
        }
        if (revision !== getAuthSessionCacheRevision()) return;
        const payload = buildEventPayload({ ...values, attachment }, currentYear.id);
        if (isEdit) {
          await updateEvent({
            eventId: initialValues?.id,
            body: payload,
          }).unwrap();

          shikshaMitraToast.success({
            message: `Event: ${values.title} has been successfully updated`,
          });
        } else {
          await createEvent({
            params: {
              academicYearId: currentYear?.id,
            },
            data: payload,
          }).unwrap();

          shikshaMitraToast.success({
            message: `Event: ${values.title} has been successfully created`,
          });
        }

        onClose(null, true);
      } catch (error: any) {
        shikshaMitraToast.error({
          message: error?.data?.message || `Failed to ${isEdit ? 'update' : 'create'} event`,
        });
      }
    },
  });

  if (isEdit && (!initialValues?.id || eventData?.id !== initialValues.id)) {
    return loadingEvent ? (
      <Box role="status" aria-label="Loading event" sx={{ p: 2 }}>
        <Skeleton height={56} />
        <Skeleton variant="rounded" height={160} />
      </Box>
    ) : (
      <Alert
        severity="error"
        action={
          <Button
            color="inherit"
            size="small"
            onClick={() => (initialValues?.id ? retryEvent() : onClose(null, false))}
          >
            {initialValues?.id ? 'Retry' : 'Cancel'}
          </Button>
        }
      >
        Could not load this event for editing.
      </Alert>
    );
  }

  const isMeetingType = formik.values.isMeeting;

  return (
    <BackPopUpChecked initialValues={formik.initialValues} currentValues={formik.values}>
      <form onSubmit={formik.handleSubmit} style={{ height: '100%' }}>
        <Box display="flex" flexDirection="column" height="100%">
          <Scrollbar
            sx={{
              p: 2,
              height: '100%',
              '& .simplebar-wrapper': {
                display: 'flex',
                flexDirection: 'column',
              },
            }}
          >
            <Grid size={{ xs: 12 }}>
              <SectionCard title="Basic Information">
                <Grid size={{ xs: 12, md: 6, sm: 3 }}>
                  <ShakingTextField error={!!(formik.touched.title && formik.errors.title)}>
                    <TextField
                      data-testid="calendar-event-title-input"
                      fullWidth
                      label="Title *"
                      name="title"
                      value={formik.values.title}
                      onChange={(e) => {
                        const value = e.target.value
                          // Remove everything except letters and spaces
                          .replace(/[^a-zA-Z\s]/g, '')
                          // Capitalize each word
                          .split(' ')
                          .map((word) =>
                            word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : ''
                          )
                          .join(' ');
                        formik.setFieldValue('title', value);
                      }}
                      error={formik.touched.title && Boolean(formik.errors.title)}
                      helperText={formik.touched.title && formik.errors.title}
                      size="small"
                    />
                  </ShakingTextField>
                </Grid>

                <Grid size={{ xs: 12, md: 6, sm: 3 }}>
                  <ShakingTextField error={!!(formik.touched.type && formik.errors.type)}>
                    <CustomSelect
                      label="Event Type *"
                      isLoading={isEventTypeDataLoading || isEventTypeDataFetching}
                      options={selectableTypes}
                      value={formik.values.type}
                      onChange={(val) => {
                        const selectedType = selectableTypes.find((option) => option.id === val);
                        return formik.setValues({
                          ...formik.values,
                          type: String(val),
                          typeName: selectedType?.name ?? '',
                          isMeeting: resolveMeetingEventType(
                            selectedType?.name,
                            selectedType?.isMeeting
                          ),
                        });
                      }}
                      formControlProps={
                        {
                          fullWidth: true,
                          sx: { minWidth: 200 },
                          'data-testid': 'calendar-event-type-select',
                        } as any
                      }
                      error={formik.touched.type && Boolean(formik.errors.type)}
                      helperText={
                        formik.touched.type && formik.errors.type ? formik.errors.type : undefined
                      }
                      valueKey="id"
                      labelKey="name"
                    />
                  </ShakingTextField>
                </Grid>

                <Grid size={{ xs: 12, md: 6, sm: 3 }}>
                  <ShakingTextField error={!!(formik.touched.audience && formik.errors.audience)}>
                    <Autocomplete
                      multiple
                      loading={isGroupDataLoading}
                      disableCloseOnSelect
                      options={groupData?.items || []}
                      getOptionLabel={(option) => option?.name || ''}
                      value={formik.values.audience
                        .map((val: any) => groupData?.items.find((opt: any) => opt.id === val))
                        .filter(Boolean)}
                      onChange={(_, newValue) =>
                        formik.setFieldValue(
                          'audience',
                          newValue.map((opt) => opt?.id)
                        )
                      }
                      renderTags={(value, getTagProps) =>
                        value.map((option, index) => (
                          <Chip
                            {...getTagProps({ index })}
                            key={option?.id}
                            label={option?.name}
                            size="small"
                            color="default"
                            variant="soft"
                            sx={{ height: 22 }}
                          />
                        ))
                      }
                      renderOption={(props, option, { selected }) => (
                        <li {...props} key={option?.id}>
                          <Checkbox
                            icon={<CheckBoxOutlineBlankIcon fontSize="small" />}
                            checkedIcon={<CheckBoxIcon fontSize="small" />}
                            checked={selected}
                          />
                          {option?.name}
                        </li>
                      )}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          data-testid="calendar-event-audience-select"
                          label="Audience *"
                          fullWidth
                          size="small"
                          error={formik.touched.audience && Boolean(formik.errors.audience)}
                          helperText={formik.touched.audience && formik.errors.audience}
                        />
                      )}
                      sx={{ minWidth: 300 }}
                    />
                  </ShakingTextField>
                </Grid>

                <Grid size={{ xs: 12 }}>
                  <ShakingTextField
                    error={!!(formik.touched.description && formik.errors.description)}
                  >
                    <Editor
                      value={formik.values.description}
                      onChange={(value) => {
                        formik.setFieldValue('description', value);
                      }}
                      placeholder="Description"
                      sx={{
                        border: `1px solid ${theme.vars.palette.grey[500]}`,
                        borderRadius: 1,
                        '&:hover': { borderColor: theme.vars.palette.text.primary },
                        ...(!!formik.touched.description &&
                          !!formik.errors.description && {
                            borderColor: theme.palette.error.main,
                          }),
                        '&:focus-within': {
                          borderColor: theme.vars.palette.text.primary,
                          borderWidth: 2,
                        },
                      }}
                    />
                  </ShakingTextField>
                </Grid>

                <Grid size={{ xs: 12 }}>
                  <FileUploader
                    value={formik.values.attachment as any}
                    multiple={false}
                    showVisibleDocumentCount={1}
                    onChange={(value) => formik.setFieldValue('attachment', value)}
                    primaryText="Click to upload event poster"
                    secondaryText="PNG, JPEG or PDF up to 5 MB. Images up to 16 megapixels."
                    disabled={formik.isSubmitting}
                    maxFileSizeMb={5}
                    error={
                      typeof formik.errors.attachment === 'string'
                        ? formik.errors.attachment
                        : undefined
                    }
                  />
                </Grid>
              </SectionCard>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <SectionCard title="Scheduling">
                {isMeetingType ? (
                  <Grid size={{ xs: 12, md: 3 }}>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={formik.values.isRecurring}
                          onChange={(e) => {
                            formik.setFieldValue('isRecurring', e.target.checked);
                            if (!e.target.checked) {
                              formik.setFieldValue('repeatFrequency', '');
                              formik.setFieldValue('repeatUntil', null);
                              formik.setFieldValue('day', '');
                            }
                          }}
                        />
                      }
                      label="Repeat Meeting"
                    />
                  </Grid>
                ) : (
                  <>
                    <Grid size={{ xs: 12, md: 4 }}>
                      <ShakingTextField
                        error={!!(formik.touched.startDate && formik.errors.startDate) || false}
                      >
                        <DateTimePicker
                          label="Start Date-Time *"
                          format="DD/MM/YYYY hh:mm"
                          value={dayjs(formik.values.startDate)}
                          onChange={(newValue) => {
                            formik.setFieldValue('startDate', newValue);
                            formik.setFieldTouched('startDate', false);

                            // Recalculate duration if endDate already selected
                            if (newValue && formik.values.endDate) {
                              const start = dayjs(newValue);
                              const end = dayjs(formik.values.endDate);

                              const diffInHours = end.diff(start, 'hour');
                              const diffInDays = end.diff(start, 'day');

                              if (diffInHours >= 24) {
                                formik.setFieldValue('durationUnit', 'days');
                                formik.setFieldValue('duration', Math.max(0, diffInDays));
                              } else {
                                formik.setFieldValue('durationUnit', 'hours');
                                formik.setFieldValue('duration', Math.max(0, diffInHours));
                              }
                            }
                          }}
                          minDateTime={dayjs(currentYear?.startDate)} // <- disables past date and time
                          maxDate={dayjs(currentYear?.endDate)}
                          sx={{ minWidth: 180, width: '100%' }}
                          slotProps={{
                            textField: {
                              'data-testid': 'calendar-event-start-datetime',
                              fullWidth: true,
                              size: 'small',
                              error:
                                !!(formik.touched.startDate && formik.errors.startDate) || false,
                              helperText:
                                formik.touched.startDate &&
                                typeof formik.errors.startDate === 'string'
                                  ? formik.errors.startDate
                                  : undefined,
                            } as any,
                          }}
                        />
                      </ShakingTextField>
                    </Grid>
                    <Grid size={{ xs: 12, md: 4 }}>
                      <ShakingTextField
                        error={!!(formik.touched.endDate && formik.errors.endDate) || false}
                      >
                        <DateTimePicker
                          label="End Date-Time *"
                          format="DD/MM/YYYY hh:mm"
                          minDateTime={dayjs(currentYear?.startDate)} // <- disables past date and time
                          maxDate={dayjs(currentYear?.endDate)}
                          value={dayjs(formik.values.endDate)}
                          onChange={(newValue) => {
                            formik.setFieldValue('endDate', newValue);
                            formik.setFieldTouched('endDate', false);
                            // Recalculate duration if startDate already selected
                            if (newValue && formik.values.startDate) {
                              const start = dayjs(formik.values.startDate);
                              const end = dayjs(newValue);

                              const diffInHours = end.diff(start, 'hour');
                              const diffInDays = end.diff(start, 'day');

                              if (diffInHours >= 24) {
                                formik.setFieldValue('durationUnit', 'days');
                                formik.setFieldValue('duration', Math.max(0, diffInDays));
                              } else {
                                formik.setFieldValue('durationUnit', 'hours');
                                formik.setFieldValue('duration', Math.max(0, diffInHours));
                              }
                            }
                          }}
                          sx={{ minWidth: 180, width: '100%' }}
                          slotProps={{
                            textField: {
                              'data-testid': 'calendar-event-end-datetime',
                              size: 'small',
                              error: !!(formik.touched.endDate && formik.errors.endDate) || false,
                              helperText: formik.touched.endDate && formik.errors.endDate,
                            } as any,
                          }}
                        />
                      </ShakingTextField>
                    </Grid>
                  </>
                )}

                {isMeetingType && formik.values.isRecurring && (
                  <>
                    <Grid size={{ xs: 12, md: 4 }}>
                      <ShakingTextField
                        error={!!(formik.touched.repeatFrequency && formik.errors.repeatFrequency)}
                      >
                        <CustomSelect
                          label="Select Frequency *"
                          options={[
                            { value: 'Daily', label: 'Daily' },
                            { value: 'Weekly', label: 'Weekly' },
                            { value: 'Monthly', label: 'Monthly' },
                            { value: 'Custom', label: 'Custom' },
                          ]}
                          value={formik.values.repeatFrequency}
                          onChange={(val) => {
                            setPendingFrequency(String(val));
                            openRecurringDialog.onTrue();
                          }}
                          formControlProps={{ fullWidth: true, sx: { minWidth: '200px' } }}
                          error={
                            formik.touched.repeatFrequency && Boolean(formik.errors.repeatFrequency)
                          }
                          helperText={
                            formik.touched.repeatFrequency &&
                            typeof formik.errors.repeatFrequency === 'string'
                              ? formik.errors.repeatFrequency
                              : undefined
                          }
                        />
                      </ShakingTextField>
                    </Grid>

                    {formik.values.repeatFrequency && (
                      <Grid size={{ xs: 12, md: 4 }}>
                        <Button
                          type="button"
                          size="small"
                          onClick={() => {
                            setPendingFrequency(formik.values.repeatFrequency);
                            openRecurringDialog.onTrue();
                          }}
                        >
                          Edit schedule
                        </Button>
                      </Grid>
                    )}
                    <CustomDialog
                      title="Recurring Schedule"
                      open={openRecurringDialog.value}
                      handleClose={() => openRecurringDialog.onFalse()}
                      maxWidth="sm"
                    >
                      <RecurringScheduleForm
                        key={pendingFrequency}
                        initialValues={{ ...formik.values, repeatFrequency: pendingFrequency }}
                        onClose={openRecurringDialog.onFalse}
                        onSubmit={(values) => {
                          formik.setValues({
                            ...formik.values,
                            ...values, // merge recurring data
                          });
                          openRecurringDialog.onFalse();
                        }}
                      />
                    </CustomDialog>
                  </>
                )}

                {!formik.values.isRecurring && isMeetingType && (
                  <>
                    <Grid size={{ xs: 12, md: 3 }}>
                      <ShakingTextField
                        error={!!(formik.touched.meetingDate && formik.errors.meetingDate)}
                      >
                        <DatePicker
                          label="Meeting Date *"
                          name="meetingDate"
                          format="DD/MM/YYYY"
                          value={formik.values.meetingDate}
                          onChange={(newValue) => formik.setFieldValue('meetingDate', newValue)}
                          slotProps={{
                            textField: {
                              fullWidth: true,
                              size: 'small',
                              error:
                                formik.touched.meetingDate && Boolean(formik.errors.meetingDate),
                              helperText:
                                formik.touched.meetingDate &&
                                typeof formik.errors.meetingDate === 'string'
                                  ? formik.errors.meetingDate
                                  : undefined,
                            },
                          }}
                        />
                      </ShakingTextField>
                    </Grid>

                    <Grid size={{ xs: 12, md: 3 }}>
                      <ShakingTextField
                        error={!!(formik.touched.startTime && formik.errors.startTime)}
                      >
                        <MobileTimePicker
                          label="Start Time *"
                          format="HH:mm"
                          name="startTime"
                          value={formik.values.startTime}
                          onChange={(newValue) => formik.setFieldValue('startTime', newValue)}
                          views={['hours', 'minutes']}
                          slotProps={{
                            textField: {
                              fullWidth: true,
                              size: 'small',
                              error: formik.touched.startTime && Boolean(formik.errors.startTime),
                              helperText:
                                formik.touched.startTime &&
                                typeof formik.errors.startTime === 'string'
                                  ? formik.errors.startTime
                                  : undefined,
                            },
                          }}
                        />
                      </ShakingTextField>
                    </Grid>
                    <Grid size={{ xs: 12, md: 3 }}>
                      <ShakingTextField error={!!(formik.touched.endTime && formik.errors.endTime)}>
                        <MobileTimePicker
                          label="End Time *"
                          format="HH:mm"
                          name="endTime"
                          value={formik.values.endTime}
                          onChange={(newValue) => {
                            formik.setFieldValue('endTime', newValue);
                          }}
                          views={['hours', 'minutes']}
                          slotProps={{
                            textField: {
                              fullWidth: true,
                              size: 'small',
                              error: formik.touched.endTime && Boolean(formik.errors.endTime),
                              helperText:
                                formik.touched.endTime && typeof formik.errors.endTime === 'string'
                                  ? formik.errors.endTime
                                  : undefined,
                            },
                          }}
                        />
                      </ShakingTextField>
                    </Grid>
                  </>
                )}

                {isMeetingType && formik.values.isRecurring && formik.values.repeatFrequency && (
                  <Grid size={{ xs: 12 }}>
                    <Box
                      sx={{
                        borderRadius: 1,
                        textAlign: 'center',
                        fontSize: 13,
                        fontWeight: 500,
                      }}
                    >
                      {getRecurrenceSummary(formik.values)}
                    </Box>
                  </Grid>
                )}
              </SectionCard>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <SectionCard
                title="Event Mode"
                paperProps={{
                  sx: {
                    m: 0,
                  },
                }}
              >
                <Grid size={{ xs: 12 }}>
                  <Box display="flex" alignItems="center" gap={1}>
                    <span>Offline</span>
                    <Switch
                      checked={formik.values.eventMode === 'online'}
                      onChange={(e) =>
                        formik.setFieldValue('eventMode', e.target.checked ? 'online' : 'offline')
                      }
                      size="small"
                    />
                    <span>Online</span>
                    {formik.touched.eventMode && formik.errors.eventMode && (
                      <FormHelperText error sx={{ pr: 3 }}>
                        {String(formik.errors.eventMode)}
                      </FormHelperText>
                    )}
                  </Box>
                </Grid>
                {formik.values.eventMode === 'online' ? (
                  <Grid size={{ xs: 12, md: 6 }}>
                    <ShakingTextField
                      error={!!(formik.touched.onlineLink && formik.errors.onlineLink)}
                    >
                      <TextField
                        data-testid="calendar-event-venue-input"
                        fullWidth
                        label="Online Meeting Link *"
                        name="onlineLink"
                        size="small"
                        value={formik.values.onlineLink}
                        onChange={formik.handleChange}
                        error={formik.touched.onlineLink && Boolean(formik.errors.onlineLink)}
                        helperText={formik.touched.onlineLink && formik.errors.onlineLink}
                      />
                    </ShakingTextField>
                  </Grid>
                ) : (
                  <Grid size={{ xs: 12, md: 6 }}>
                    <ShakingTextField error={!!(formik.touched.venue && formik.errors.venue)}>
                      <TextField
                        fullWidth
                        label="Venue *"
                        size="small"
                        name="venue"
                        value={formik.values.venue}
                        error={formik.touched.venue && Boolean(formik.errors.venue)}
                        helperText={formik.touched.venue && formik.errors.venue}
                        onChange={formik.handleChange}
                      />
                    </ShakingTextField>
                  </Grid>
                )}
              </SectionCard>
            </Grid>
          </Scrollbar>
          <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
            <Button
              variant="outlined"
              size="small"
              onClick={() => onClose(null, false)}
              disabled={formik.isSubmitting}
              startIcon={<Iconify icon={GlobalIcons.cancel} />}
            >
              Cancel
            </Button>
            <Button
              data-testid="calendar-event-submit-button"
              variant="contained"
              size="small"
              type="submit"
              loading={formik.isSubmitting || addEventTypeLoading || updateEventTypeLoading}
              startIcon={
                <Iconify
                  icon={initialValues ? GlobalIcons.edit : GlobalIcons.submit}
                  width={initialValues ? 16 : 20}
                  height={initialValues ? 16 : 20}
                />
              }
            >
              {initialValues ? 'Update' : 'Submit'}
            </Button>
          </DialogActions>
        </Box>
      </form>
    </BackPopUpChecked>
  );
};

export default AddEvent;
