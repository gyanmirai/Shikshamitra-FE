import { it, expect } from 'vitest';
import { hasNavigationPermission } from 'src/utils/permissions';

import transportModule, { transportPaths, transportReportPermissions } from './transport-menu';

it('shows Reports only with the backend report View grant and its visibility permission', () => {
  expect(transportReportPermissions).toEqual({
    view: 'Transport.Reports.View',
    generate: 'Transport.Reports.Add',
  });

  const items = Object.values(transportModule).flatMap((groups) =>
    groups.flatMap((group) => group.items)
  );
  const reports = items.find((item) => item.path === transportPaths.reports);
  expect(reports).toMatchObject({
    permissionName: 'Transport.Reports.View',
    visibilityPermissionName: 'ShikshaMitra.Module.Transport.Reports',
    requiredAllPermissions: ['ShikshaMitra.Module.Transport.Reports'],
  });

  const visible = ['ShikshaMitra.Module.Transport.Reports'];
  const canNavigate = (names: string[]) =>
    hasNavigationPermission(
      names.map((name) => ({ name, isGranted: true })),
      reports?.permissionName,
      reports && 'requiredAllPermissions' in reports ? reports.requiredAllPermissions : undefined
    );

  expect(canNavigate([...visible, 'Transport.Reports.View'])).toBe(true);
  expect(canNavigate([...visible, 'Transport.Reports.Add'])).toBe(false);
  expect(canNavigate(['Transport.Reports.View'])).toBe(false);
  expect(canNavigate([...visible, 'ShikshaMitra.Module.Transport.Reports.View'])).toBe(false);
});
