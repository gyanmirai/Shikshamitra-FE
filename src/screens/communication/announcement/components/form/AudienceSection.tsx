import { useFormikContext } from 'formik';
import { useState, useEffect } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { skipToken } from '@reduxjs/toolkit/query';
import { FormSectionCard } from 'src/components/form-section-card';
import { useGetAcademicHierarchyQuery } from 'src/redux/board/boardApi';
import { useGetCommunicationGroupAudienceQuery } from 'src/redux/communication/academic-audience-api';
import {
  Grid,
  Chip,
  Alert,
  Radio,
  Stack,
  MenuItem,
  TextField,
  FormLabel,
  RadioGroup,
  FormControl,
  Autocomplete,
  FormControlLabel,
} from '@mui/material';

import {
  createAutoAudience,
  updateAutoAudienceScope,
  ANNOUNCEMENT_SCOPE_FIELDS,
  getAutoAudienceScopeControls,
  clearDisabledAutoAudienceScope,
} from '../../audienceSelection';

import type { IAudience, ISchoolWiseAnnouncement } from '../../type';
import type {
  AnnouncementStaffType,
  AnnouncementScopeField,
  AnnouncementAudienceRole,
} from '../../audienceSelection';

type ScopeOption = { id: string; name: string };
const ALL = 'all';
const roles: AnnouncementAudienceRole[] = ['Parents', 'Staff', 'Students'];

function ScopeSelector({
  label,
  items,
  ids,
  disabled,
  helperText,
  onChange,
}: {
  label: string;
  items: ScopeOption[];
  ids: string[];
  disabled?: boolean;
  helperText?: string;
  onChange: (ids: string[]) => void;
}) {
  const all = { id: ALL, name: 'All' };
  const unavailableSelection = !disabled && ids.some((id) => !items.some((item) => item.id === id));
  const selected = ids.map(
    (id) => items.find((item) => item.id === id) ?? { id, name: 'Saved selection' }
  );

  return (
    <Autocomplete
      multiple
      fullWidth
      disableClearable
      disabled={disabled}
      options={[all, ...items]}
      value={disabled ? [] : selected.length ? selected : [all]}
      getOptionKey={(item) => item.id}
      getOptionLabel={(item) => item.name}
      isOptionEqualToValue={(item, value) => item.id === value.id}
      onChange={(_, next) =>
        onChange(
          next.at(-1)?.id === ALL
            ? []
            : next.filter((item) => item.id !== ALL).map((item) => item.id)
        )
      }
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          size="small"
          error={unavailableSelection}
          helperText={
            unavailableSelection
              ? 'A saved option is unavailable. Choose a valid option or select All.'
              : helperText
          }
        />
      )}
    />
  );
}

export default function AudienceSection({
  academicYearId,
  savedScopeWasCleared,
}: {
  academicYearId?: string;
  savedScopeWasCleared?: boolean;
}) {
  const { values, setValues, setFieldValue } = useFormikContext<ISchoolWiseAnnouncement>();
  const auto = values.autoGroup ?? createAutoAudience();
  const isAuto = values.audienceMode === 'AutoGroup';
  const isCustom = values.audienceMode === 'CustomGroup';
  const [search, setSearch] = useState('');
  const [requestedSearch, setRequestedSearch] = useState('');
  useEffect(() => {
    const timeout = setTimeout(() => setRequestedSearch(search.trim()), 250);
    return () => clearTimeout(timeout);
  }, [search]);

  const hierarchy = useGetAcademicHierarchyQuery(
    isAuto && academicYearId ? academicYearId : skipToken
  );
  const groups = useGetCommunicationGroupAudienceQuery(
    isCustom && academicYearId
      ? { academicYearId, search: requestedSearch, maxResultCount: 25 }
      : skipToken
  );
  const savedGroups = values.audience.filter((entry) => entry.kind === 'group');
  const groupOptions: IAudience[] = (groups.currentData?.items ?? []).map(({ id, name }) => ({
    kind: 'group',
    value: id,
    label: name,
    name,
    color: undefined,
  }));
  const groupValues = savedGroups.map(
    (entry) => groupOptions.find((group) => group.value === entry.value) ?? entry
  );

  const scopeControls = getAutoAudienceScopeControls(auto);
  const boards = hierarchy.currentData?.items ?? [];
  const mediums = boards.find((item) => item.id === auto.boardIds[0])?.educationMediums ?? [];
  const organizations =
    mediums.find((item) => item.id === auto.mediumIds[0])?.educationMediumStages ?? [];
  const classes =
    organizations.find((item) => item.id === auto.organizationIds[0])?.standards ?? [];
  const divisions = classes.find((item) => item.id === auto.classIds[0])?.divisions ?? [];
  const scopeOptions: Record<AnnouncementScopeField, { label: string; items: ScopeOption[] }> = {
    boardIds: { label: 'Board', items: boards },
    mediumIds: { label: 'Medium', items: mediums },
    organizationIds: { label: 'Organization', items: organizations },
    classIds: { label: 'Class', items: classes },
    divisionIds: { label: 'Division', items: divisions },
  };
  const firstUnavailableParent = hierarchy.currentData
    ? ANNOUNCEMENT_SCOPE_FIELDS.findIndex((field) =>
        auto[field].some((id) => !scopeOptions[field].items.some((option) => option.id === id))
      )
    : -1;
  const changeScope = (field: AnnouncementScopeField, ids: string[]) =>
    setFieldValue('autoGroup', updateAutoAudienceScope(auto, field, ids));

  return (
    <FormSectionCard
      title="Audience"
      icon={GlobalIcons.studentProfile}
      descriptionTooltip="Set who should receive this announcement."
    >
      <FormControl>
        <FormLabel id="announcement-audience-mode">Audience mode</FormLabel>
        <RadioGroup
          row
          aria-labelledby="announcement-audience-mode"
          value={values.audienceMode ?? ''}
          onChange={(_, value) =>
            setValues((previous) => ({
              ...previous,
              audienceMode: value === 'AutoGroup' ? 'AutoGroup' : 'CustomGroup',
              audience: [],
              autoGroup: createAutoAudience(),
            }))
          }
        >
          <FormControlLabel value="AutoGroup" control={<Radio size="small" />} label="Auto Group" />
          <FormControlLabel
            value="CustomGroup"
            control={<Radio size="small" />}
            label="Custom Group"
          />
        </RadioGroup>
      </FormControl>

      {!values.audienceMode && values.audience.length > 0 && (
        <Alert severity="info">
          This draft has saved recipients. Choose an audience mode to replace them.
        </Alert>
      )}

      {isCustom && (
        <Autocomplete
          multiple
          fullWidth
          loading={groups.isFetching}
          options={groupOptions}
          value={groupValues}
          filterOptions={(options) => options}
          isOptionEqualToValue={(option, value) => option.value === value.value}
          getOptionLabel={(option) => option.label}
          onInputChange={(_, input, reason) => {
            if (reason === 'input' || reason === 'clear') setSearch(input);
          }}
          onChange={(_, next) => setFieldValue('audience', next)}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Saved groups"
              size="small"
              error={groups.isError}
              helperText={
                groups.isError
                  ? 'Could not load saved groups.'
                  : 'Search groups from Group Management.'
              }
            />
          )}
        />
      )}

      {isAuto && (
        <Stack spacing={2}>
          {savedScopeWasCleared && (
            <Alert severity="warning">
              Incompatible filters from this draft were cleared. Review the audience before saving.
            </Alert>
          )}
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Autocomplete
                multiple
                options={roles}
                value={auto.roles}
                onChange={(_, next) =>
                  setFieldValue(
                    'autoGroup',
                    clearDisabledAutoAudienceScope({
                      ...auto,
                      roles: next,
                      staffType: next.includes('Staff') ? auto.staffType : 'All',
                    })
                  )
                }
                renderValue={(selected, getItemProps) =>
                  selected.map((role, index) => {
                    const { key, ...props } = getItemProps({ index });
                    return <Chip key={key} {...props} label={role} size="small" />;
                  })
                }
                renderInput={(params) => <TextField {...params} label="Recipients" size="small" />}
              />
            </Grid>
            {auto.roles.includes('Staff') && (
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Staff type"
                  value={auto.staffType}
                  onChange={(event) =>
                    setFieldValue(
                      'autoGroup.staffType',
                      event.target.value as AnnouncementStaffType
                    )
                  }
                >
                  <MenuItem value="All">All staff</MenuItem>
                  <MenuItem value="Teaching">Teaching staff</MenuItem>
                  <MenuItem value="NonTeaching">Non-teaching staff</MenuItem>
                </TextField>
              </Grid>
            )}
          </Grid>
          {hierarchy.isError && <Alert severity="error">Could not load the academic scope.</Alert>}
          <Grid container spacing={2}>
            {ANNOUNCEMENT_SCOPE_FIELDS.map((field, index) => {
              const { label, items } = scopeOptions[field];
              const reason =
                scopeControls[field] ??
                (firstUnavailableParent !== -1 && index > firstUnavailableParent
                  ? `Choose a valid ${scopeOptions[ANNOUNCEMENT_SCOPE_FIELDS[firstUnavailableParent]].label.toLowerCase()} first.`
                  : undefined);
              const noOptions = !items.length && !auto[field].length;
              const helper =
                reason ??
                (!hierarchy.currentData
                  ? hierarchy.isFetching
                    ? 'Loading academic options…'
                    : 'Academic options are unavailable.'
                  : noOptions
                    ? 'No options are configured for this selection.'
                    : undefined);
              return (
                <Grid key={field} size={{ xs: 12, sm: 6 }}>
                  <ScopeSelector
                    label={label}
                    items={items}
                    ids={auto[field]}
                    disabled={Boolean(reason || !hierarchy.currentData || noOptions)}
                    helperText={helper}
                    onChange={(ids) => changeScope(field, ids)}
                  />
                </Grid>
              );
            })}
          </Grid>
        </Stack>
      )}
    </FormSectionCard>
  );
}
