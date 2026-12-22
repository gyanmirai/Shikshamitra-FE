export type FamilyMember = 'father' | 'mother' | 'spouse';

export function hasFamilyDetails(values: Record<string, unknown>, key: FamilyMember) {
  const filled = (value: unknown) => Boolean(String(value ?? '').trim());
  type Location = { name?: string; isoCode?: string } | null;
  const country = values[`${key}Country`] as Location;
  const state = values[`${key}State`] as Location;
  const city = values[`${key}City`] as Location | string;
  const defaultCountry = country?.name === 'India' && country.isoCode === 'IN';
  // New forms preselect India even when no contact was entered.
  return (
    (!defaultCountry && (filled(country?.name) || filled(country?.isoCode))) ||
    filled(state?.name) ||
    filled(state?.isoCode) ||
    filled(typeof city === 'string' ? city : city?.name) ||
    ['Occupation', 'ContactNo', 'Address1', 'Address2', 'Address3', 'PinCode'].some((field) =>
      filled(values[key + field])
    )
  );
}
