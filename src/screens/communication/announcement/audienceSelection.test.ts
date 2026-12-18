import { it, expect, describe } from 'vitest';

import {
  createAutoAudience,
  updateAutoAudienceScope,
  getAutoAudienceScopeControls,
  clearDisabledAutoAudienceScope,
} from './audienceSelection';

describe('announcement audience scope', () => {
  const selected = {
    ...createAutoAudience(),
    roles: ['Parents'] as const,
    boardIds: ['board-a'],
    mediumIds: ['english'],
    organizationIds: ['organization-a'],
    classIds: ['class-5'],
    divisionIds: ['division-a'],
  };
  const full = { ...selected, roles: [...selected.roles] };

  it('disables all scope fields until a recipient role is chosen', () => {
    const disabled = getAutoAudienceScopeControls(createAutoAudience());
    expect(Object.values(disabled).every(Boolean)).toBe(true);
  });

  it('clears selected staff roles when Staff is removed from the audience', () => {
    const selected = {
      ...createAutoAudience(),
      roles: ['Parents'] as ['Parents'],
      staffRoleIds: ['teacher-role'],
    };

    expect(clearDisabledAutoAudienceScope(selected).staffRoleIds).toEqual([]);
  });

  it.each([
    [
      'boardIds',
      ['board-a', 'board-b'],
      ['mediumIds', 'organizationIds', 'classIds', 'divisionIds'],
    ],
    ['mediumIds', ['english', 'hindi'], ['organizationIds', 'classIds', 'divisionIds']],
    ['organizationIds', ['organization-a', 'organization-b'], ['classIds', 'divisionIds']],
    ['classIds', ['class-5', 'class-6'], ['divisionIds']],
  ] as const)(
    'clears every lower field when %s becomes multiple or All',
    (field, values, descendants) => {
      [[...values], []].forEach((ids) => {
        const changed = updateAutoAudienceScope(full, field, ids);
        const controls = getAutoAudienceScopeControls(changed);
        expect(controls[field]).toBeUndefined();
        descendants.forEach((name) => {
          expect(changed[name]).toEqual([]);
          expect(controls[name]).toBeTruthy();
        });
      });
    }
  );

  it('requires a specific organization before filtering by class and division', () => {
    const selection = { ...full, organizationIds: [] };
    const disabled = getAutoAudienceScopeControls(selection);
    expect(disabled.classIds).toBe('Select one organization to choose a class.');
    expect(disabled.divisionIds).toBe('Select one organization to choose a class.');
    expect(clearDisabledAutoAudienceScope(selection)).toMatchObject({
      classIds: [],
      divisionIds: [],
    });
  });

  it('restores a lower field only after all its prerequisites are selected', () => {
    const selection = updateAutoAudienceScope(full, 'boardIds', ['board-b']);
    expect(getAutoAudienceScopeControls(selection).mediumIds).toBeUndefined();
    expect(getAutoAudienceScopeControls(selection).organizationIds).toBeTruthy();
    expect(selection.mediumIds).toEqual([]);
  });

  it('clears the academic class and division filters for a staff-only audience', () => {
    const staff = clearDisabledAutoAudienceScope({ ...full, roles: ['Staff'] });
    expect(staff).toMatchObject({
      organizationIds: ['organization-a'],
      classIds: [],
      divisionIds: [],
    });
    expect(getAutoAudienceScopeControls(staff).classIds).toBe(
      'Select Parents or Students to choose a class.'
    );
  });
  it('clears class and division when multiple mediums are selected', () => {
    const initial = {
      ...createAutoAudience(),
      roles: ['Parents'] as ['Parents'],
      boardIds: ['board-a'],
      organizationIds: ['organization-a'],
      mediumIds: ['english'],
      classIds: ['class-5'],
      divisionIds: ['division-a'],
    };

    expect(updateAutoAudienceScope(initial, 'mediumIds', ['english', 'hindi'])).toMatchObject({
      mediumIds: ['english', 'hindi'],
      classIds: [],
      divisionIds: [],
    });
  });

  it('clears division when multiple classes are selected', () => {
    const initial = {
      ...createAutoAudience(),
      roles: ['Parents'] as ['Parents'],
      boardIds: ['board-a'],
      organizationIds: ['organization-a'],
      mediumIds: ['english'],
      classIds: ['class-5'],
      divisionIds: ['division-a'],
    };

    expect(updateAutoAudienceScope(initial, 'classIds', ['class-5', 'class-6'])).toMatchObject({
      classIds: ['class-5', 'class-6'],
      divisionIds: [],
    });
  });

  it('clears organisations and descendants when the board changes', () => {
    const initial = {
      ...createAutoAudience(),
      roles: ['Parents'] as ['Parents'],
      boardIds: ['board-a'],
      mediumIds: ['english'],
      organizationIds: ['organization-a'],
      classIds: ['class-5'],
      divisionIds: ['division-a'],
    };

    expect(updateAutoAudienceScope(initial, 'boardIds', ['board-b'])).toMatchObject({
      boardIds: ['board-b'],
      mediumIds: [],
      organizationIds: [],
      classIds: [],
      divisionIds: [],
    });
  });
});
