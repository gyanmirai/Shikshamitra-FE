import { it, expect, describe } from 'vitest';
import { studentPath } from 'src/routes/paths';
import { actionMatrixRows } from 'src/screens/security/role/permission-matrix-model';
import { draftChanges, catalogueStates } from 'src/screens/security/role/permission-draft-state';
import { getNodeActionPermissionNamesForAction } from 'src/screens/security/role/account-settings-permissions';

import studentModule, { studentPermissions } from './student-menu';

const features = [
  'Records.StudentList',
  'Records.HouseManagement',
  'Records.StudentICard',
  'Records.Certificates',
  'Records.CertificateTemplates',
  'Records.Reports',
  'Records.Settings',
  'Records.Changes',
  'Records.Transitions',
  'Records.Overrides',
  'Records.GuardianAccess',
  'Records.AppAccess',
  'IdentityCompliance',
];
const viewAddFeatures = [
  'Records.Overrides',
  'Records.GuardianAccess',
  'Records.AppAccess',
  'Records.CertificateTemplates',
];
const names = features.flatMap((feature) =>
  (viewAddFeatures.includes(feature) ? ['View', 'Add'] : ['View', 'Add', 'Delete']).map(
    (action) => `Students.${feature}.${action}`
  )
);
const birthdayViewNames = [
  'Students.Records.Birthdays.View',
  'Students.Records.Birthdays.OfficeScope.View',
];
const studentListFeatures = [
  'Records.StudentList',
  'Records.Changes',
  'Records.Transitions',
  'Records.Overrides',
  'Records.GuardianAccess',
  'Records.AppAccess',
  'IdentityCompliance',
];
const provider = { providerName: 'U', providerKey: 'profile-user' };
const catalogue = {
  groups: [
    {
      name: 'Students',
      displayName: 'Students',
      permissions: [...names, ...birthdayViewNames].map((name, i) => ({
        name,
        displayName: name,
        isGranted: i % 2 === 0,
        allowedProviders: [],
        grantedProviders: i % 2 === 0 ? [{ providerName: 'R', providerKey: 'staff' }] : [],
      })),
    },
  ],
  overrides: { 'Students.Records.Changes.Add': 'deny' as const },
};
const records = studentModule()[studentPath][0].items.find(
  (node) => node.title === 'Student Records'
)!;

describe('Student Records menu-aligned permission matrix', () => {
  it('keeps actual menu entries and policy permissions in the Records permission matrix', () => {
    const rows = actionMatrixRows(records, {
      catalogue,
      provider,
      states: catalogueStates(catalogue, provider),
    });
    expect(rows.filter((row) => !row.group).map((row) => row.title)).toEqual([
      'Student List',
      'Birthday',
      'Birthday office scope',
      'House Management',
      'I-Card',
      'Certificates',
      'Certificate Settings',
      'Records reports',
      'Student reports',
      'Policy Settings',
    ]);
  });

  it.each(['View', 'Add', 'Delete'])(
    'keeps existing %s workflow grants manageable through Student List',
    (action) => {
      expect(
        getNodeActionPermissionNamesForAction(
          studentPermissions.records.studentList,
          action,
          catalogue.groups[0].permissions
        ).toSorted()
      ).toEqual(
        studentListFeatures
          .flatMap((feature) =>
            (viewAddFeatures.includes(feature) ? ['View', 'Add'] : [action])
              .filter((permissionAction) => permissionAction === action)
              .map((permissionAction) => `Students.${feature}.${permissionAction}`)
          )
          .toSorted()
      );
    }
  );

  it('keeps the navigation guard on StudentList.View', () => {
    expect(records.children?.find((node) => node.title === 'Student List')?.permissionName).toBe(
      'Students.Records.StudentList.View'
    );
  });

  it('preserves existing partial grants and explicit denials until an administrator edits them', () => {
    const states = catalogueStates(catalogue, provider);
    actionMatrixRows(records, { catalogue, provider, states });
    expect(states['Students.Records.Changes.Add']).toBe('deny');
    expect(draftChanges(catalogue, provider, states)).toEqual([]);
  });
});
