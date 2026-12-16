import { useFormikContext } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import React, { memo, useEffect, useCallback } from 'react';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { priorityBadgeColors } from 'src/utils/communication-priority-colors';
import { importanceValue } from 'src/redux/communication/communicationMappers';
import { Box, Grid, TextField, Typography, Autocomplete } from '@mui/material';
import { SubjectColorIndicator } from 'src/components/subject-color/SubejctColor';
import CommunicationPrioritySelect from 'src/screens/communication/components/CommunicationPrioritySelect';
import { useGetAnnouncementTypeOptionsQuery } from 'src/redux/communication/setting/announcementTypeSetting';
import {
  type CommunicationPriorityOption,
  useGetCommunicationPriorityOptionsQuery,
} from 'src/redux/communication/setting/catalogSettingsApi';

import type { ISchoolWiseAnnouncementFormValues } from '../../type';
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

const BasicInformationSection = ({ academicYear }: { academicYear: string }) => {
  const { values, errors, touched, setValues, setFieldValue, setFieldTouched, resetForm, dirty } =
    useFormikContext<ISchoolWiseAnnouncementFormValues>();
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
    <FormSectionCard
      title="Announcement Details"
      icon={GlobalIcons.notebook}
      descriptionTooltip="Set the title, announcement type, and priority for this academic year."
    >
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            label="Academic year"
            value={academicYear}
            fullWidth
            size="small"
            slotProps={{ input: { readOnly: true } }}
          />
        </Grid>
        {/* Title */}
        <Grid size={{ xs: 12, sm: 6 }}>
          <ShakingTextField error={!!(touched.title && errors.title)}>
            <TextField
              fullWidth
              label="Title *"
              name="title"
              value={values.title}
              onChange={(event) => setFieldValue('title', event.target.value)}
              onBlur={() => setFieldTouched('title', true)}
              slotProps={{ htmlInput: { maxLength: 256 } }}
              error={touched.title && Boolean(errors.title)}
              helperText={touched.title && errors.title}
              size="small"
            />
          </ShakingTextField>
        </Grid>

        {/* Announcement Type */}
        <Grid size={{ xs: 12, sm: 6 }}>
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
              renderOption={({ key, ...props }, option) => (
                <Box key={key} component="li" {...props}>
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
                  label="Announcement type *"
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

        {/* Priority */}
        <Grid size={{ xs: 12, sm: 6 }}>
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
      </Grid>
    </FormSectionCard>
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
