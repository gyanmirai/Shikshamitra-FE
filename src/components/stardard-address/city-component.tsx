import type { ICity, IState, ICountry } from 'country-state-city';
import type { TextFieldProps, AutocompleteProps } from '@mui/material';

import React, { useMemo } from 'react';
import { City, State } from 'country-state-city';
import { TextField, Typography, Autocomplete } from '@mui/material';

export const resolveCityComponentStateCode = (
  stateValue?: Partial<IState>,
  countryValue?: Partial<ICountry>
) => {
  const countryCode = stateValue?.countryCode || countryValue?.isoCode || '';
  if (!countryCode) {
    return '';
  }

  if (stateValue?.isoCode) {
    return stateValue.isoCode;
  }

  const stateName = stateValue?.name?.trim().toLowerCase();
  if (!stateName) {
    return '';
  }

  return (
    State.getStatesOfCountry(countryCode).find(
      (state) => state.name.trim().toLowerCase() === stateName
    )?.isoCode || ''
  );
};

function cityDisplayName(name: string, countryCode: string, stateCode: string) {
  const trimmed = name.trim().replace(/,+$/, '').trimEnd();
  if (countryCode === 'IN' && stateCode === 'GJ' && trimmed.toLowerCase() === 'dangs (india)') {
    return 'Dangs';
  }
  return trimmed;
}

export function getCityOptions(countryCode: string, stateCode: string) {
  const cities = new Map<string, ICity>();
  City.getCitiesOfState(countryCode, stateCode).forEach((city) => {
    const name = cityDisplayName(city.name, countryCode, stateCode);
    const key = name.toLowerCase();
    if (!cities.has(key) || city.name === name) cities.set(key, { ...city, name });
  });
  return Array.from(cities.values()).sort((a, b) => a.name.localeCompare(b.name));
}

const CityComponent = ({
  onChange,
  error,
  helperText,
  value,
  stateValue,
  countryValue,
  textFieldProps,
  ...filedProps
}: Partial<
  AutocompleteProps<Partial<ICity>, false, false, false> &
    Omit<TextFieldProps, 'onChange'> & {
      stateValue?: Partial<IState>;
      countryValue?: Partial<ICountry>;
    } & {
      textFieldProps?: Partial<TextFieldProps>;
    }
>) => {
  const countryCode = stateValue?.countryCode || countryValue?.isoCode || '';
  const stateCode = useMemo(
    () => resolveCityComponentStateCode(stateValue, countryValue),
    [countryValue, stateValue]
  );
  const allCities = useMemo(
    () =>
      stateValue?.name && countryCode && stateCode ? getCityOptions(countryCode, stateCode) : [],
    [countryCode, stateCode, stateValue?.name]
  );
  return (
    <Autocomplete
      noOptionsText={
        <Typography variant="caption">
          {stateValue?.name ? 'No City Found' : 'Select a state first'}
        </Typography>
      }
      fullWidth
      value={value?.name ? value : null}
      onChange={onChange}
      isOptionEqualToValue={(option, val) =>
        option.name?.toLowerCase() ===
        cityDisplayName(val.name ?? '', countryCode, stateCode).toLowerCase()
      }
      getOptionKey={(option: any) =>
        `${option?.countryCode || ''}-${option?.stateCode || ''}-${option?.name || ''}`
      }
      renderOption={(props, option: any) => {
        const { key, ...optionProps } = props;
        return (
          <li
            key={
              key || `${option?.countryCode || ''}-${option?.stateCode || ''}-${option?.name || ''}`
            }
            {...optionProps}
          >
            {`${option?.name}`}
          </li>
        );
      }}
      disabled={!stateValue?.name || !countryCode || !stateCode}
      options={allCities || []}
      getOptionLabel={(option) => cityDisplayName(option.name ?? '', countryCode, stateCode)}
      renderInput={(params) => (
        <TextField
          {...params}
          fullWidth
          size="small"
          label="City"
          error={error}
          helperText={helperText}
          {...textFieldProps}
          sx={{
            ...(error && {
              '& .MuiOutlinedInput-root.Mui-disabled .MuiOutlinedInput-notchedOutline': {
                borderColor: 'error.main',
              },
              '& .MuiInputLabel-root.Mui-disabled': {
                color: 'error.main',
              },
            }),
          }}
        />
      )}
      label="City"
      {...filedProps}
    />
  );
};

export default CityComponent;
