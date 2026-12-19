import type { ReactNode } from 'react';
import type { IdentityRoleOption } from 'src/redux/role/roleApi';

import { useState, useEffect } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { getIn, useFormikContext } from 'formik';
import { skipToken } from '@reduxjs/toolkit/query';
import ShakingTextField from 'src/components/shaking-text-field';
import { useGetRolesQuery } from 'src/redux/role/roleApi';
import { FormSectionCard } from 'src/components/form-section-card';
import { useGetAcademicHierarchyQuery } from 'src/redux/board/boardApi';
import { useGetCommunicationGroupAudienceQuery } from 'src/redux/communication/academic-audience-api';
import {
  Grid,
  Alert,
  Radio,
  Stack,
  Button,
  Skeleton,
  MenuItem,
  TextField,
  FormLabel,
  RadioGroup,
  FormControl,
  Autocomplete,
  FormHelperText,
  FormControlLabel,
} from '@mui/material';

import { AnnouncementSkeletonRegion } from '../AnnouncementSkeletons';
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
type StaffRoleOption = { id: string; name: string };
const ALL = 'all';
const ALL_ROLES: StaffRoleOption = { id: ALL, name: 'All roles' };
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
      size="small"
      fullWidth
      slotProps={{ chip: { variant: 'soft' } }}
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
  skeletonLoading = false,
  hideModeErrorText = false,
  groupOptional = false,
  boardBesideRecipients = false,
  showFieldGuidance = true,
  showValidationErrors = false,
  descriptionTooltip = 'Set who should receive this announcement.',
  children,
}: {
  academicYearId?: string;
  savedScopeWasCleared?: boolean;
  skeletonLoading?: boolean;
  hideModeErrorText?: boolean;
  groupOptional?: boolean;
  boardBesideRecipients?: boolean;
  showFieldGuidance?: boolean;
  showValidationErrors?: boolean;
  descriptionTooltip?: string;
  children?: ReactNode;
}) {
  const { values, errors, touched, submitCount, setValues, setFieldValue, setFieldTouched } =
    useFormikContext<ISchoolWiseAnnouncement>();
  const fieldError = (name: string) => {
    const message = getIn(errors, name);
    return (showValidationErrors || submitCount > 0 || getIn(touched, name)) &&
      typeof message === 'string'
      ? message
      : undefined;
  };
  const modeError = fieldError('audienceMode');
  const recipientsError = fieldError('autoGroup.roles');
  const groupsError = fieldError('audience');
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
  const staffRolesQuery = useGetRolesQuery(undefined, {
    skip: !isAuto || !auto.roles.includes('Staff'),
  });
  const groups = useGetCommunicationGroupAudienceQuery(
    isCustom && academicYearId
      ? { academicYearId, search: requestedSearch, maxResultCount: 25 }
      : skipToken
  );
  const scopePending = skeletonLoading && hierarchy.isFetching;
  const groupsPending = skeletonLoading && groups.isFetching;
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

  const renderScopeField = (field: AnnouncementScopeField, index: number) => {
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
      <Grid
        key={field}
        size={{ xs: 12, md: 4 }}
        role={scopePending && index === 0 ? 'status' : undefined}
        aria-label={scopePending && index === 0 ? 'Loading academic scope' : undefined}
        aria-busy={scopePending && index === 0 ? true : undefined}
      >
        {scopePending ? (
          <Skeleton aria-hidden variant="rounded" height={36} />
        ) : (
          <ScopeSelector
            label={label}
            items={items}
            ids={auto[field]}
            disabled={Boolean(reason || !hierarchy.currentData || noOptions)}
            helperText={showFieldGuidance ? helper : undefined}
            onChange={(ids) => changeScope(field, ids)}
          />
        )}
      </Grid>
    );
  };
  const staffTypeField = auto.roles.includes('Staff') && (
    <Grid size={{ xs: 12, md: 4 }}>
      <TextField
        select
        fullWidth
        size="small"
        label="Staff type"
        value={auto.staffType}
        onChange={(event) =>
          setFieldValue('autoGroup.staffType', event.target.value as AnnouncementStaffType)
        }
      >
        <MenuItem value="All">All staff</MenuItem>
        <MenuItem value="Teaching">Teaching staff</MenuItem>
        <MenuItem value="NonTeaching">Non-teaching staff</MenuItem>
      </TextField>
    </Grid>
  );
  const staffRoleOptions: StaffRoleOption[] = (
    staffRolesQuery.currentData?.items ??
    staffRolesQuery.data?.items ??
    []
  )
    .filter((role): role is IdentityRoleOption & { id: string; name: string } =>
      Boolean(role.id && role.name?.trim())
    )
    .map(({ id, name }) => ({ id, name: name.trim() }));
  const selectedStaffRoles: StaffRoleOption[] = auto.staffRoleIds.map(
    (id) => staffRoleOptions.find((role) => role.id === id) ?? { id, name: 'Saved role' }
  );
  const unavailableStaffRoleOptions = selectedStaffRoles.filter(
    (selected) => !staffRoleOptions.some((role) => role.id === selected.id)
  );
  const staffRoleOptionsUnavailable =
    !staffRolesQuery.isFetching &&
    !staffRolesQuery.isError &&
    unavailableStaffRoleOptions.length > 0;
  const staffRolesField = auto.roles.includes('Staff') && (
    <Grid size={{ xs: 12, md: 4 }}>
      <Stack spacing={0.5}>
        <Autocomplete<StaffRoleOption, true, true>
          multiple
          size="small"
          fullWidth
          disableClearable
          slotProps={{ chip: { variant: 'soft', color: 'default' } }}
          loading={staffRolesQuery.isFetching}
          loadingText="Loading staff roles…"
          noOptionsText="No staff roles are available."
          options={[ALL_ROLES, ...staffRoleOptions, ...unavailableStaffRoleOptions]}
          value={selectedStaffRoles.length ? selectedStaffRoles : [ALL_ROLES]}
          getOptionKey={(role) => role.id}
          getOptionLabel={(role) => role.name}
          isOptionEqualToValue={(role, value) => role.id === value.id}
          onChange={(_, next) => {
            const selectedIds =
              next.at(-1)?.id === ALL
                ? []
                : next.filter((role) => role.id !== ALL).map((role) => role.id);
            setFieldValue('autoGroup.staffRoleIds', selectedIds);
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Staff roles"
              size="small"
              error={staffRolesQuery.isError || staffRoleOptionsUnavailable}
              helperText={
                staffRolesQuery.isError
                  ? 'Could not load roles.'
                  : staffRoleOptionsUnavailable
                    ? 'A saved role is unavailable. Choose a valid role or All roles.'
                    : undefined
              }
            />
          )}
        />
        {staffRolesQuery.isError && (
          <Button
            size="small"
            onClick={() => staffRolesQuery.refetch()}
            sx={{ alignSelf: 'flex-start' }}
          >
            Retry staff roles
          </Button>
        )}
      </Stack>
    </Grid>
  );

  return (
    <FormSectionCard
      title="Audience"
      icon={GlobalIcons.studentProfile}
      descriptionTooltip={descriptionTooltip}
    >
      <ShakingTextField error={Boolean(modeError)}>
        <FormControl required={!groupOptional} error={Boolean(modeError)}>
          <FormLabel id="announcement-audience-mode">
            {groupOptional ? 'Group audience' : 'Audience mode'}
          </FormLabel>
          <RadioGroup
            id="announcement-audience-mode-field"
            row
            name="audienceMode"
            aria-labelledby="announcement-audience-mode"
            aria-required={!groupOptional}
            aria-invalid={Boolean(modeError)}
            aria-describedby={modeError ? 'announcement-audience-mode-error' : undefined}
            tabIndex={modeError ? -1 : undefined}
            onBlur={() => setFieldTouched('audienceMode', true)}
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
            <FormControlLabel
              value="AutoGroup"
              control={<Radio size="small" />}
              label="Auto Group"
            />
            <FormControlLabel
              value="CustomGroup"
              control={<Radio size="small" />}
              label="Custom Group"
            />
          </RadioGroup>
          {modeError && (
            <FormHelperText
              id="announcement-audience-mode-error"
              sx={hideModeErrorText ? { position: 'absolute', clipPath: 'inset(50%)' } : undefined}
            >
              {modeError}
            </FormHelperText>
          )}
        </FormControl>
      </ShakingTextField>

      {!values.audienceMode && values.audience.length > 0 && (
        <Alert severity="info">
          This draft has saved recipients. Choose an audience mode to replace them.
        </Alert>
      )}

      {isCustom && (
        <ShakingTextField error={Boolean(groupsError)}>
          <Autocomplete
            id="announcement-audience-groups"
            multiple
            size="small"
            fullWidth
            slotProps={{ chip: { variant: 'soft' } }}
            loading={groups.isFetching}
            loadingText={
              skeletonLoading ? (
                <AnnouncementSkeletonRegion label="Loading saved groups">
                  <Skeleton aria-hidden width="80%" />
                  <Skeleton aria-hidden width="65%" />
                </AnnouncementSkeletonRegion>
              ) : undefined
            }
            options={groupsPending ? [] : groupOptions}
            value={groupValues}
            filterOptions={(options) => options}
            isOptionEqualToValue={(option, value) => option.value === value.value}
            getOptionLabel={(option) => option.label}
            onInputChange={(_, input, reason) => {
              if (reason === 'input' || reason === 'clear') setSearch(input);
            }}
            onChange={(_, next) => setFieldValue('audience', next)}
            onBlur={() => setFieldTouched('audience', true)}
            renderInput={(params) => (
              <TextField
                {...params}
                required
                name="audience"
                label="Saved groups"
                size="small"
                error={Boolean(groupsError) || groups.isError}
                helperText={
                  groupsPending ? (
                    <Skeleton role="status" aria-label="Loading saved groups" width="60%" />
                  ) : (
                    groupsError ||
                    (groups.isError
                      ? 'Could not load saved groups.'
                      : showFieldGuidance
                        ? 'Search groups from Group Management.'
                        : undefined)
                  )
                }
              />
            )}
          />
        </ShakingTextField>
      )}

      {isAuto && (
        <Stack spacing={2}>
          {savedScopeWasCleared && (
            <Alert severity="warning">
              Incompatible filters from this draft were cleared. Review the audience before saving.
            </Alert>
          )}
          {!scopePending && hierarchy.isError && (
            <Alert severity="error">Could not load the academic scope.</Alert>
          )}
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 4 }}>
              <ShakingTextField error={Boolean(recipientsError)}>
                <Autocomplete
                  id="announcement-audience-recipients"
                  multiple
                  size="small"
                  fullWidth
                  options={roles}
                  slotProps={{ chip: { variant: 'soft' } }}
                  value={auto.roles}
                  onBlur={() => setFieldTouched('autoGroup.roles', true)}
                  onChange={(_, next) =>
                    setFieldValue(
                      'autoGroup',
                      clearDisabledAutoAudienceScope({
                        ...auto,
                        roles: next,
                        staffType: next.includes('Staff') ? auto.staffType : 'All',
                        staffRoleIds: next.includes('Staff') ? auto.staffRoleIds : [],
                      })
                    )
                  }
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      required
                      name="autoGroup.roles"
                      label="Recipients"
                      size="small"
                      error={Boolean(recipientsError)}
                      helperText={recipientsError}
                    />
                  )}
                />
              </ShakingTextField>
            </Grid>
            {boardBesideRecipients && ANNOUNCEMENT_SCOPE_FIELDS.map(renderScopeField)}
            {staffRolesField}
            {staffTypeField}
          </Grid>
          {!boardBesideRecipients && (
            <Grid container spacing={2}>
              {ANNOUNCEMENT_SCOPE_FIELDS.map(renderScopeField)}
            </Grid>
          )}
        </Stack>
      )}
      {children}
    </FormSectionCard>
  );
}
