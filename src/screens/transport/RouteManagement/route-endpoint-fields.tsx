import type { RefObject } from 'react';
import type { FormikProps } from 'formik';
import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { useId, useRef, useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import ShakingTextField from 'src/components/shaking-text-field';
import { useGetRouteSchoolGateQuery } from 'src/redux/transport/vehicle-management/route-planning-api';
import {
  Grid,
  Stack,
  Button,
  Divider,
  Checkbox,
  TextField,
  Typography,
  FormHelperText,
  FormControlLabel,
} from '@mui/material';

import { getSetupDirections } from './route-setup-model';
import { RouteEndpointPicker } from './route-endpoint-picker';
import {
  routeEndpointPairs,
  schoolEndpointLabel,
  routeEndpointLabels,
} from './route-endpoints-model';

import type { RouteSetupValues } from './route-setup-model';
import type { RouteEndpoint, RouteEndpoints, RouteEndpointKey } from './route-endpoints-model';

type FieldsProps = {
  form: FormikProps<RouteSetupValues>;
  academicMediumId: string;
  disabled?: boolean;
};
type SchoolGate = ReturnType<typeof useGetRouteSchoolGateQuery>;

function EndpointField({
  form,
  fieldKey,
  pairedKey,
  academicMediumId,
  disabled,
  schoolGate,
  previousLocations,
}: FieldsProps & {
  fieldKey: RouteEndpointKey;
  pairedKey: RouteEndpointKey;
  schoolGate: SchoolGate;
  previousLocations: RefObject<RouteEndpoints>;
}) {
  const name = `routeEndpoints.${fieldKey}`;
  const label = routeEndpointLabels[fieldKey];
  const value = form.values.routeEndpoints[fieldKey] ?? null;
  const { touched, error } = form.getFieldMeta<RouteEndpoint | null>(name);
  const fieldError = touched ? error : undefined;
  const checked = value?.source === 'School';
  const [requestedSchool, setRequestedSchool] = useState(false);
  const helpId = useId();
  const showSchoolHelp = requestedSchool && !schoolGate.currentData && !schoolGate.isFetching;

  const setEndpoint = (endpoint: RouteEndpoint | null) => {
    const endpoints = form.values.routeEndpoints;
    if (endpoint?.source === 'School' && endpoints[pairedKey]?.source === 'School') {
      form.setFieldValue(
        'routeEndpoints',
        {
          ...endpoints,
          [fieldKey]: endpoint,
          [pairedKey]: previousLocations.current[pairedKey] ?? null,
        },
        false
      );
      form.setFieldError(`routeEndpoints.${pairedKey}`, undefined);
    } else {
      form.setFieldValue(name, endpoint, false);
    }
    form.setFieldError(name, undefined);
    setRequestedSchool(false);
  };

  function changeSchool(nextChecked: boolean) {
    if (!nextChecked) {
      setEndpoint(previousLocations.current[fieldKey] ?? null);
    } else if (schoolGate.currentData) {
      previousLocations.current[fieldKey] = value;
      setEndpoint({ source: 'School', label: schoolEndpointLabel });
    } else {
      setRequestedSchool(true);
    }
  }

  return (
    <Stack spacing={0.5}>
      <FormControlLabel
        sx={{ alignSelf: 'flex-start' }}
        label="Use saved school location"
        control={
          <Checkbox
            size="small"
            checked={checked}
            disabled={disabled || (!checked && !schoolGate.currentData && schoolGate.isFetching)}
            onChange={(_event, nextChecked) => changeSchool(nextChecked)}
            slotProps={{
              input: {
                'aria-label': `Use saved school location for ${label.toLowerCase()}`,
                'aria-describedby': showSchoolHelp ? helpId : undefined,
              },
            }}
          />
        }
      />
      {showSchoolHelp && (
        <Stack direction="row" spacing={1} alignItems="baseline" useFlexGap flexWrap="wrap">
          <FormHelperText id={helpId} error role="status">
            {schoolGate.isError
              ? 'Could not load the saved school location.'
              : 'Set the school location in Transport Settings or choose a location below.'}
          </FormHelperText>
          {schoolGate.isError && (
            <Button
              type="button"
              size="small"
              disabled={disabled}
              onClick={() => schoolGate.refetch()}
            >
              Retry
            </Button>
          )}
        </Stack>
      )}
      {checked ? (
        <ShakingTextField error={Boolean(fieldError)}>
          <TextField
            name={name}
            label={label}
            value={value.label || schoolEndpointLabel}
            size="small"
            fullWidth
            required
            disabled={disabled}
            error={Boolean(fieldError)}
            helperText={fieldError}
            slotProps={{ input: { readOnly: true } }}
            sx={{ '& .MuiInputBase-root': { bgcolor: 'action.hover' } }}
          />
        </ShakingTextField>
      ) : (
        <RouteEndpointPicker
          name={name}
          label={label}
          value={value}
          academicMediumId={academicMediumId}
          disabled={disabled}
          error={fieldError}
          onBlur={() => form.setFieldTouched(name, true, false)}
          onChange={setEndpoint}
        />
      )}
    </Stack>
  );
}

export function RouteEndpointFields(props: FieldsProps) {
  const { form, academicMediumId } = props;
  const tenantId = useSelector((state: RootState) => state.auth.sessionContext?.tenantId);
  const previousLocations = useRef<RouteEndpoints>({});
  const schoolGate = useGetRouteSchoolGateQuery(
    academicMediumId && tenantId ? { academicMediumId, tenantId } : skipToken
  );

  return (
    <Stack spacing={2}>
      {getSetupDirections(form.values.direction).map((direction) => (
        <Stack
          key={direction}
          component="section"
          aria-label={`${direction} endpoints`}
          spacing={1}
        >
          <Divider />
          <Typography component="h3" variant="subtitle1">
            {direction}
          </Typography>
          <Grid container spacing={{ xs: 1.5, sm: 2 }} alignItems="flex-end">
            {routeEndpointPairs[direction].map((key, index, pair) => (
              <Grid key={key} size={{ xs: 12, sm: 6 }}>
                <EndpointField
                  {...props}
                  fieldKey={key}
                  pairedKey={index === 0 ? pair[1] : pair[0]}
                  schoolGate={schoolGate}
                  previousLocations={previousLocations}
                />
              </Grid>
            ))}
          </Grid>
        </Stack>
      ))}
    </Stack>
  );
}
