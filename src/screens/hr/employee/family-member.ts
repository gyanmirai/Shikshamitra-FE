export type FamilyMember = 'father' | 'mother' | 'spouse';

export function hasFamilyDetails(values: Record<string, unknown>, key: FamilyMember) {
  const filled = (value: unknown) => Boolean(String(value ?? '').trim());
  const country = values[`${key}Country`] as { isoCode?: string } | null;
  // New forms preselect India even when no contact was entered.
  return (
    (filled(country?.isoCode) && country?.isoCode !== 'IN') ||
    ['Occupation', 'ContactNo', 'Address1', 'Address2', 'Address3', 'PinCode'].some((field) =>
      filled(values[key + field])
    ) ||
    ['City', 'State'].some((field) => filled((values[key + field] as { name?: string })?.name))
  );
}
