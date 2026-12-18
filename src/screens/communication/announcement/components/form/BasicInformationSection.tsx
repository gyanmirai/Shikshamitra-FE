import { useFormikContext } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import React, { memo, useEffect } from 'react';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Grid, TextField, Typography, Autocomplete } from '@mui/material';
import { SubjectColorIndicator } from 'src/components/subject-color/SubejctColor';
import { useGetAnnouncementTypeOptionsQuery } from 'src/redux/communication/setting/announcementTypeSetting';
import { announcementPriorityOptions } from '../../announcementPriority';
import { AnnouncementFieldSkeleton } from '../AnnouncementSkeletons';

import type { ISchoolWiseAnnouncement } from '../../type';
import type { IAnnouncementType } from '../../../settings/AnnouncementType/Components/type';

const BasicInformationSection = ({
  academicYear,
  isAcademicYearLoading,
}: {
  academicYear: string;
  isAcademicYearLoading?: boolean;
}) => {
  const { values, errors, touched, setValues, setFieldValue, setFieldTouched, resetForm, dirty } =
    useFormikContext<ISchoolWiseAnnouncement>();
  const { id } = values;

  const {
    currentData: announcementTypeData,
    isFetching: loadingTypes,
    isError: typesLoadFailed,
  } = useGetAnnouncementTypeOptionsQuery(
    { maxResultCount: 1000 },
    { refetchOnMountOrArgChange: true, refetchOnFocus: true }
  );
  const announcementTypes: (IAnnouncementType & { isActive?: boolean; isDefault?: boolean })[] =
    announcementTypeData?.items ?? [];
  const activeAnnouncementTypes = announcementTypes.filter((item) => item.isActive !== false);
  const defaultType =
    loadingTypes || typesLoadFailed
      ? undefined
      : activeAnnouncementTypes.find((item) => item.isDefault);
  const selectedType = values.type[0];

  const typeWasEdited = touched.type;
  useEffect(() => {
    const type = !id && !selectedType && !typeWasEdited ? defaultType : undefined;
    if (!type) return;
    const withDefaults = (current: ISchoolWiseAnnouncement) => ({ ...current, type: [type] });

    if (dirty) setValues(withDefaults, false);
    else resetForm({ values: withDefaults(values), touched });
  }, [defaultType, dirty, id, resetForm, selectedType, setValues, touched, typeWasEdited, values]);

  return (
    <FormSectionCard
      title="Announcement Details"
      icon={GlobalIcons.notebook}
      descriptionTooltip="Set the title, announcement type, and priority for this academic year."
    >
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          {isAcademicYearLoading ? (
            <AnnouncementFieldSkeleton label="Loading academic year" />
          ) : (
            <TextField
              label="Academic year"
              value={academicYear}
              fullWidth
              size="small"
              slotProps={{ input: { readOnly: true } }}
            />
          )}
        </Grid>
        {/* Title */}
        <Grid size={{ xs: 12, sm: 6 }}>
          <ShakingTextField error={!!(touched.title && errors.title)}>
            <TextField
              fullWidth
              required
              label="Title"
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
          {loadingTypes ? (
            <AnnouncementFieldSkeleton label="Loading announcement types" />
          ) : (
            <ShakingTextField error={!!(touched.type && errors.type)}>
              <Autocomplete
                fullWidth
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
                    required
                    name="type"
                    label="Announcement type"
                    size="small"
                    error={typesLoadFailed || Boolean(touched.type && errors.type)}
                    helperText={
                      typesLoadFailed
                        ? 'Could not load announcement types.'
                        : Array.isArray(errors.type)
                          ? errors.type.join(', ')
                          : (touched.type && errors.type) || undefined
                    }
                  />
                )}
              />
            </ShakingTextField>
          )}
        </Grid>

        {/* Priority */}
        <Grid size={{ xs: 12, sm: 6 }}>
          <ShakingTextField error={Boolean(touched.priority && errors.priority)}>
            <CustomSelect
              fullWidth
              required
              size="small"
              label="Priority"
              name="priority"
              options={[...announcementPriorityOptions]}
              optionColorKey="optionColor"
              value={values.priority ?? ''}
              onChange={(value) => setFieldValue('priority', Number(value))}
              onBlur={() => setFieldTouched('priority', true)}
              error={Boolean(touched.priority && errors.priority)}
              helperText={(touched.priority && errors.priority) || undefined}
            />
          </ShakingTextField>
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
