import { it, expect, describe } from 'vitest';
import { academicType } from 'src/redux/tagTypes';

import {
  substitutionCreateInvalidationTags,
  substitutionStatusInvalidationTags,
} from './substitutionManagementApi';

describe('substitution management cache invalidation', () => {
  it.each([
    ['create', substitutionCreateInvalidationTags],
    ['status change', substitutionStatusInvalidationTags],
  ] as const)('refreshes affected lectures and teacher suggestions after %s', (_, tags) => {
    expect(tags).toEqual([
      academicType.substitutionList,
      academicType.substitutionDashboard,
      academicType.substitutionDuties,
      academicType.substitutionAvailability,
      academicType.substitutionDailySheet,
      academicType.substitutionAnalytics,
      academicType.substitutionAffectedLectures,
      academicType.substitutionSuggestions,
    ]);
    expect(tags).not.toContain(academicType.substitutionCreateMetadata);
    expect(tags).not.toContain(academicType.substitutionLectures);
  });
});
