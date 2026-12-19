export type AnnouncementAudienceMode = 'AutoGroup' | 'CustomGroup';
export type AnnouncementAudienceRole = 'Parents' | 'Staff' | 'Students';
export type AnnouncementStaffType = 'All' | 'Teaching' | 'NonTeaching';

export const ANNOUNCEMENT_SCOPE_FIELDS = [
  'boardIds',
  'mediumIds',
  'organizationIds',
  'classIds',
  'divisionIds',
] as const;
export type AnnouncementScopeField = (typeof ANNOUNCEMENT_SCOPE_FIELDS)[number];

export interface AnnouncementAutoAudience extends Record<AnnouncementScopeField, string[]> {
  roles: AnnouncementAudienceRole[];
  staffType: AnnouncementStaffType;
  staffRoleIds: string[];
}

export function createAutoAudience(): AnnouncementAutoAudience {
  return {
    roles: [],
    staffType: 'All',
    staffRoleIds: [],
    boardIds: [],
    mediumIds: [],
    organizationIds: [],
    classIds: [],
    divisionIds: [],
  };
}

const exactlyOne = (ids: string[]) => new Set(ids).size === 1;

export function getAutoAudienceScopeControls(selection: AnnouncementAutoAudience) {
  const board = selection.roles.length ? undefined : 'Select at least one recipient type.';
  const medium =
    board ?? (exactlyOne(selection.boardIds) ? undefined : 'Select one board to choose a medium.');
  const organization =
    medium ??
    (exactlyOne(selection.mediumIds) ? undefined : 'Select one medium to choose an organization.');
  const coversStudents =
    selection.roles.includes('Parents') || selection.roles.includes('Students');
  const classScope =
    organization ??
    (!coversStudents
      ? 'Select Parents or Students to choose a class.'
      : !exactlyOne(selection.organizationIds)
        ? 'Select one organization to choose a class.'
        : undefined);
  const division =
    classScope ??
    (exactlyOne(selection.classIds) ? undefined : 'Select one class to choose a division.');

  return {
    boardIds: board,
    mediumIds: medium,
    organizationIds: organization,
    classIds: classScope,
    divisionIds: division,
  };
}

export function clearDisabledAutoAudienceScope(
  selection: AnnouncementAutoAudience
): AnnouncementAutoAudience {
  const controls = getAutoAudienceScopeControls(selection);
  const staffRoleIds = selection.staffRoleIds ?? [];
  const clearStaffRoles = !selection.roles.includes('Staff') && staffRoleIds.length > 0;
  const blocked = ANNOUNCEMENT_SCOPE_FIELDS.filter(
    (field) => controls[field] && selection[field].length
  );
  if (!blocked.length && !clearStaffRoles && selection.staffRoleIds) return selection;

  const result = { ...selection, staffRoleIds: clearStaffRoles ? [] : staffRoleIds };
  blocked.forEach((field) => {
    result[field] = [];
  });
  return result;
}

export function updateAutoAudienceScope(
  selection: AnnouncementAutoAudience,
  field: AnnouncementScopeField,
  ids: string[]
): AnnouncementAutoAudience {
  if (getAutoAudienceScopeControls(selection)[field])
    return clearDisabledAutoAudienceScope(selection);

  const chosen = [...new Set(ids)];
  if (
    chosen.length === selection[field].length &&
    chosen.every((id) => selection[field].includes(id))
  ) {
    return clearDisabledAutoAudienceScope(selection);
  }

  const next = { ...selection, [field]: chosen };
  ANNOUNCEMENT_SCOPE_FIELDS.slice(ANNOUNCEMENT_SCOPE_FIELDS.indexOf(field) + 1).forEach(
    (dependent) => {
      next[dependent] = [];
    }
  );
  return clearDisabledAutoAudienceScope(next);
}
