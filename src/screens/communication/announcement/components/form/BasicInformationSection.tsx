import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { useFormikContext } from 'formik';
import { Editor } from 'src/components/editor';
import { useTheme } from '@mui/material/styles';
import { skipToken } from '@reduxjs/toolkit/query';
import FileUploader from 'src/components/custom-upload';
import ShakingTextField from 'src/components/shaking-text-field';
import { CheckBox, CheckBoxOutlineBlank } from '@mui/icons-material';
import React, { memo, useState, useEffect, useCallback } from 'react';
import { priorityBadgeColors } from 'src/utils/communication-priority-colors';
import { importanceValue } from 'src/redux/communication/communicationMappers';
import { SubjectColorIndicator } from 'src/components/subject-color/SubejctColor';
import { SectionCard } from 'src/screens/hr/employee/employee-form-fields/InformationFields';
import { Box, Grid, Chip, Checkbox, TextField, Typography, Autocomplete } from '@mui/material';
import CommunicationPrioritySelect from 'src/screens/communication/components/CommunicationPrioritySelect';
import { useGetAnnouncementTypeOptionsQuery } from 'src/redux/communication/setting/announcementTypeSetting';
import { useGetCommunicationGroupAudienceQuery, useGetCommunicationStudentAudienceQuery } from 'src/redux/communication/academic-audience-api';
import {
  type CommunicationPriorityOption,
  useGetCommunicationPriorityOptionsQuery,
} from 'src/redux/communication/setting/catalogSettingsApi';

import type { IAudience, ISchoolWiseAnnouncementFormValues } from '../../type';
import type { IAnnouncementType } from '../../../settings/AnnouncementType/Components/type';

function priorityFields(priority: CommunicationPriorityOption | null) {
  return {
    priorityId: priority?.id ?? null,
    priorityBadgeColor: priority?.badgeColor ?? null,
    importance_level: priority
      ? {
          levelName: priority.name,
          description: priority.name,
          color: priorityBadgeColors[priority.badgeColor ?? 'neutral'],
        }
      : null,
  };
}

const BasicInformationSection = () => {
  const { values, errors, touched, setValues, setFieldValue, setFieldTouched, resetForm, dirty } =
    useFormikContext<ISchoolWiseAnnouncementFormValues>();
  const theme = useTheme();
  const priorities = useGetCommunicationPriorityOptionsQuery();
  const activePriorities = priorities.currentData;
  const previousImportance = values.importance_level?.levelName;
  const { id, priorityId } = values;
  const priorityWasEdited = touched.priorityId;

  const applyPriority = useCallback(
    (priority: CommunicationPriorityOption | null) => {
      if (!priority) setFieldTouched('priorityId', true, false);
      setValues((current) => ({ ...current, ...priorityFields(priority) }));
    },
    [setFieldTouched, setValues]
  );

  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const [audienceSearch, setAudienceSearch] = useState('');
  const [requestedAudienceSearch, setRequestedAudienceSearch] = useState('');
  useEffect(() => {
    const timeout = setTimeout(() => setRequestedAudienceSearch(audienceSearch.trim()), 250);
    return () => clearTimeout(timeout);
  }, [audienceSearch]);
  const { currentData: studentAudience, isFetching: loadingAudience } =
    useGetCommunicationStudentAudienceQuery(
      academicYearId
        ? { academicYearId, search: requestedAudienceSearch, maxResultCount: 25 }
        : skipToken
    );
  const { currentData: groupAudience, isFetching: loadingGroups } = useGetCommunicationGroupAudienceQuery(
    academicYearId ? { academicYearId, search: requestedAudienceSearch, maxResultCount: 25 } : skipToken
  );
  const audienceOptions: IAudience[] = [
    ...(groupAudience?.items ?? [])

      .map((group) => ({
        kind: 'group' as const,
        value: group.id,
        label: group.name,
        name: group.name,
        color: undefined,
      })),
    ...(studentAudience?.items ?? []).map((student) => ({
      kind: 'student' as const,
      value: student.id,
      label: student.grNumber ? `${student.name} (${student.grNumber})` : student.name,
      name: student.name,
      color: undefined,
    })),
  ];
  const { currentData: announcementTypeData, isFetching: loadingTypes } =
    useGetAnnouncementTypeOptionsQuery({ maxResultCount: 1000 });
  const announcementTypes: (IAnnouncementType & { isActive?: boolean; isDefault?: boolean })[] =
    announcementTypeData?.items ?? [];
  const activeAnnouncementTypes = announcementTypes.filter((item) => item.isActive !== false);
  const defaultType = activeAnnouncementTypes.find((item) => item.isDefault);
  const selectedType = values.type[0];

  const typeWasEdited = touched.type;
  useEffect(() => {
    const type = !id && !selectedType && !typeWasEdited ? defaultType : undefined;
    const priority =
      !priorityId && !priorityWasEdited
        ? activePriorities?.find((item) =>
            id
              ? Boolean(previousImportance) &&
                item.legacyLevel === importanceValue(previousImportance)
              : item.isDefault
          )
        : undefined;

    if (!type && !priority) return;

    const withDefaults = (current: ISchoolWiseAnnouncementFormValues) => ({
      ...current,
      ...(type ? { type: [type] } : {}),
      ...(priority ? priorityFields(priority) : {}),
    });

    if (dirty) setValues(withDefaults, false);
    else resetForm({ values: withDefaults(values), touched });
  }, [
    activePriorities,
    defaultType,
    dirty,
    id,
    previousImportance,
    priorityId,
    priorityWasEdited,
    resetForm,
    selectedType,
    setValues,
    touched,
    typeWasEdited,
    values,
  ]);

  return (
    <SectionCard title="Basic Information">
      {/* Title */}
      <Grid size={{ xs: 12, md: 6, sm: 3 }}>
        <ShakingTextField error={!!(touched.title && errors.title)}>
          <TextField
            fullWidth
            label="Title *"
            name="title"
            value={values.title}
            onChange={(e) => {
              const value = e.target.value
                .replace(/[^a-zA-Z\s]/g, '')
                .split(' ')
                .map((word) =>
                  word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : ''
                )
                .join(' ');
              setFieldValue('title', value);
            }}
            error={touched.title && Boolean(errors.title)}
            helperText={touched.title && errors.title}
            size="small"
          />
        </ShakingTextField>
      </Grid>

      {/* Announcement Type */}
      <Grid size={{ xs: 12, md: 6, sm: 3 }}>
        <ShakingTextField error={!!(touched.type && errors.type)}>
          <Autocomplete
            fullWidth
            loading={loadingTypes}
            options={activeAnnouncementTypes}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            value={selectedType ?? null}
            onChange={(_, newValue) => {
              setFieldTouched('type', true, false);
              setFieldValue('type', newValue ? [newValue] : []);
            }}
            getOptionLabel={(option) => option.announcementType}
            renderOption={(props, option) => (
              <Box component="li" {...props}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <SubjectColorIndicator color={option.color} />
                  <Typography variant="caption" fontSize="13px">
                    {option.announcementType}
                  </Typography>
                </Box>
              </Box>
            )}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Announcement Type *"
                size="small"
                error={touched.type && Boolean(errors.type)}
                helperText={
                  Array.isArray(errors.type)
                    ? errors.type.join(', ')
                    : (touched.type && errors.type) || undefined
                }
              />
            )}
          />
        </ShakingTextField>
      </Grid>

      {/* Audience */}
      <Grid size={{ xs: 12, md: 6, sm: 3 }}>
        <ShakingTextField error={!!(touched.audience && errors.audience)}>
          <Autocomplete
            multiple
            disableCloseOnSelect
            loading={loadingAudience || loadingGroups}
            options={audienceOptions}
            filterOptions={(rows) => rows}
            onInputChange={(_, input) => setAudienceSearch(input)}
            getOptionLabel={(option) => option?.label || ''}
            value={values.audience}
            onChange={(_, newValue) => setFieldValue('audience', newValue)}
            isOptionEqualToValue={(option, value) => option.value === value.value}
            renderTags={(value, getTagProps) =>
              value.map((option, index) => (
                <Chip
                  {...getTagProps({ index })}
                  key={option?.value}
                  label={option?.label}
                  size="small"
                  color="default"
                  variant="soft"
                  sx={{ height: 22 }}
                />
              ))
            }
            renderOption={(props, option, { selected }) => (
              <li {...props} key={option?.value}>
                <Checkbox
                  icon={<CheckBoxOutlineBlank fontSize="small" />}
                  checkedIcon={<CheckBox fontSize="small" />}
                  checked={selected}
                />
                {option?.label}
              </li>
            )}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Audience *"
                fullWidth
                size="small"
                error={touched.audience && Boolean(errors.audience)}
                helperText={
                  Array.isArray(errors.audience)
                    ? errors.audience.join(', ')
                    : (touched.audience && errors.audience) || undefined
                }
              />
            )}
            sx={{ minWidth: 300 }}
          />
        </ShakingTextField>
      </Grid>

      {/* Priority */}
      <Grid size={{ xs: 12, md: 6, sm: 3 }}>
        <CommunicationPrioritySelect
          options={activePriorities ?? []}
          value={
            priorityId
              ? {
                  id: priorityId,
                  name: previousImportance || 'Saved priority',
                  badgeColor: values.priorityBadgeColor,
                }
              : null
          }
          onChange={applyPriority}
          onBlur={() => setFieldTouched('priorityId', true, false)}
          loading={priorities.isFetching}
          error={priorities.isError}
          helperText={priorities.isError ? 'Could not load priorities.' : undefined}
        />
      </Grid>

      {/* Description */}
      <Grid size={{ xs: 12 }}>
        <Editor
          value={values.description}
          onChange={(value) => setFieldValue('description', value)}
          placeholder="Description"
          sx={{
            border: `1px solid ${theme.vars.palette.grey[500]}`,
            borderRadius: 1,
            '&:hover': { borderColor: theme.vars.palette.text.primary },
            ...(!!touched.description &&
              !!errors.description && {
                borderColor: theme.palette.error.main,
              }),
            '&:focus-within': {
              borderColor: theme.vars.palette.text.primary,
              borderWidth: 2,
            },
          }}
        />
      </Grid>

      {/* File Uploader */}
      <Grid size={{ xs: 12 }}>
        <FileUploader
          value={values.attachment}
          multiple={false}
          showVisibleDocumentCount={1}
          onChange={(value) => setFieldValue('attachment', value)}
          primaryText="Please Upload Your File"
          secondaryText="Maximum file size is 5MB"
        />
      </Grid>
    </SectionCard>
  );
};

/**
 * Memoization Justification:
 * This component is memoized because it contains expensive text input and editor components.
 * It sits inside a Formik context and should only re-render when its specific field values change.
 * However, since it consumes Formik context directly, strict React.memo might be bypassed if context changes.
 * Ideally, we should pass props, but for now we rely on Formik's optimization or React.memo if parent passes props.
 * Here we use memo to prevent re-renders from parent state changes not affecting the form.
 */
export default memo(BasicInformationSection);
