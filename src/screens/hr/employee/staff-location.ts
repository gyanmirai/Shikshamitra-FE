type LocationOption = {
  name?: string | null;
  isoCode?: string | null;
} | null;

export const normalizeLocationOption = (value?: LocationOption) => {
  const name = value?.name?.trim();
  const isoCode = value?.isoCode?.trim();

  return name && isoCode ? { name, isoCode } : null;
};
