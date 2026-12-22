import { toDateOnly } from 'src/utils/date-only';

import { normalizeLocationOption } from './staff-location';

export const buildWorkExperiencePayload = (experience: any) => ({
  id: experience.id,
  mediumStageName: experience.mediumStageName?.trim() ?? '',
  designation: experience.designation?.trim(),
  department: experience.department?.trim(),
  country: normalizeLocationOption(experience.country),
  state: normalizeLocationOption(experience.state),
  city: experience.city?.name?.trim() ?? '',
  startDate: toDateOnly(experience.startDate) || null,
  endDate: toDateOnly(experience.endDate) || null,
});
