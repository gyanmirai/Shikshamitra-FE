import { toDateOnly } from 'src/utils/date-only';

type LocationOption = {
  name?: string | null;
  isoCode?: string | null;
} | null;

const normalizeLocationOption = (value: LocationOption) => {
  const name = value?.name?.trim();
  const isoCode = value?.isoCode?.trim();

  return name && isoCode ? { name, isoCode } : null;
};

export const buildWorkExperiencePayload = (experience: any) => ({
  id: experience.id,
  mediumStageName: experience.mediumStageName ?? '',
  designation: experience.designation,
  department: experience.department,
  country: normalizeLocationOption(experience.country),
  state: normalizeLocationOption(experience.state),
  city: experience.city?.name ?? '',
  startDate: toDateOnly(experience.startDate) || null,
  endDate: toDateOnly(experience.endDate) || null,
});
