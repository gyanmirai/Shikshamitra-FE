import { it, expect, describe } from 'vitest';

import { hrLeavePolicyPermissions, hrPolicyActionPermissions } from './hr-policy-permissions';

const flattenTitles = (items: any[]): string[] =>
  items.flatMap((item) => [item.title, ...flattenTitles(item.children || [])]);

const flattenItems = (items: any[]): any[] =>
  items.flatMap((item) => [item, ...flattenItems(item.children || [])]);

describe('HR production menu', () => {
  it('exposes HR MVP routes with production permissions', async () => {
    process.env.BUILD_STATIC_EXPORT = process.env.BUILD_STATIC_EXPORT ?? 'false';
    const { default: hrModule, hrPaths, hrPermissions, hrPilotPermissions, schoolCpdPermissions, appraisalPermissions, teacherPilotPermissions, teacherPilotWorkPermissions, teacherPilotCpdPermissions } = await import('./hr-menus');
    expect(hrPermissions.policyActions).toBe(hrPolicyActionPermissions);
    expect(hrPaths.policyActions).toBe(hrPolicyActionPermissions);
    expect(hrPermissions.policies.leavePolicies).toBe(hrLeavePolicyPermissions.root);
    const navItems = Object.values(hrModule()).flatMap((sections) =>
      sections.flatMap((section) => section.items)
    );
    const titles = flattenTitles(navItems);

    expect(titles).toContain('I-card');
    expect(titles).toContain('Performance Management');

    expect(titles).toContain('Staff Directory');
    expect(titles).not.toContain('Employee List');
    expect(titles).not.toContain('Policy Impact');
    expect(titles).not.toContain('Holiday Impact');
    const items = flattenItems(navItems);
    const staff = items.find((item) => item.title === 'Staff');
    expect(staff.children.slice(0, 2)).toMatchObject([
      {
        title: 'Staff Onboarding',
        path: hrPaths.employee.onboarding,
        permissionName: hrPermissions.employee.onboarding,
        shortcutKey: 'Alt+H+E+2',
      },
      {
        title: 'Staff Directory',
        path: hrPaths.employee.list,
        exactMatch: true,
        permissionName: hrPermissions.employee.list,
        shortcutKey: 'Alt+H+E+1',
      },
    ]);
    expect(items.find((item) => item.title === 'I-card')).toMatchObject({
      path: '/hr/i-card',
      permissionName: hrPermissions.employee.iCard,
    });
    const performanceManagement = items.find((item) => item.title === 'Performance Management');
    expect(performanceManagement).toMatchObject({
      path: hrPaths.professionalManagement.root,
      permissionName: [...appraisalPermissions, ...teacherPilotPermissions],
    });
    const { getNodePermissionActions, getAffectedNodePermissionNames } =
      await import('src/screens/security/role/account-settings-permissions');
    const [appraisals] = performanceManagement.permissionChildren;
    const catalogue = [...appraisalPermissions, ...teacherPilotPermissions].map((name) => ({ name, isGranted: false }));
    const actions = getNodePermissionActions(appraisals.permissionName, catalogue);
    expect(actions).toEqual(['Manage', 'Self', 'Review', 'Resolve']);
    actions.forEach((action) => {
      expect([...getAffectedNodePermissionNames(appraisals, action, true, catalogue)])
        .toEqual([`HR.PerformanceManagement.Appraisal.${  action}`]);
    });
    expect(performanceManagement.children.map((item: any) => item.title)).toEqual([
      'Staff Appraisals', 'School CPD', 'My Work', 'CPD Verification', 'Development Setup',
    ]);
    expect(performanceManagement.children[0]).toMatchObject({
      path: hrPaths.professionalManagement.appraisals,
      permissionName: ['Manage', 'Self', 'Review', 'Resolve'].map((action) => `HR.PerformanceManagement.Appraisal.${  action}`),
    });
    expect(performanceManagement.children[1]).toMatchObject({
      path: hrPaths.professionalManagement.schoolCpd,
      permissionName: schoolCpdPermissions,
    });
    expect(performanceManagement.children[2]).toMatchObject({
      path: hrPaths.professionalManagement.myWork,
      permissionName: teacherPilotWorkPermissions,
    });
    expect(performanceManagement.children[3]).toMatchObject({
      path: hrPaths.professionalManagement.cpdVerification,
      permissionName: teacherPilotCpdPermissions,
    });
    expect(performanceManagement.children[4]).toMatchObject({
      path: hrPaths.professionalManagement.pilotSetup,
      permissionName: hrPilotPermissions.manageCohort,
    });
    expect(items.find((item) => item.title === 'Run Payroll')).toMatchObject({
      path: hrPaths.payroll.runPayroll,
      permissionName: ['HR.PayrollManagement.RunPayroll.View', 'HR.PayrollManagement.RunPayroll.ReviewSection'],
    });
    const policyMenu = items.find((item) => item.title === 'Policies & Rules');
    expect(policyMenu?.children?.[0]).toMatchObject({
      title: 'Overview',
      path: hrPaths.policies.root,
      exactMatch: true,
      permissionName: hrPermissions.policies.root,
    });
    expect(policyMenu?.children?.map((item: any) => item.title)).toEqual([
      'Overview',
      'Work Calendars',
      'Attendance Policies',
      'Leave Policies',
      'Payroll Policies',
      'Policy Assignments',
    ]);
    expect(policyMenu?.children?.map((item: any) => item.shortcutKeyName)).toEqual([
      'Alt+H+Y+0',
      'Alt+H+Y+1',
      'Alt+H+Y+2',
      'Alt+H+Y+3',
      'Alt+H+Y+4',
      'Alt+H+Y+5',
    ]);
    expect(items.find((item) => item.title === 'Leave Policies')).toMatchObject({
      path: hrPaths.policies.leavePolicies,
      permissionName: 'HR.LeaveManagement.Setting.LeavePolicy',
    });
    expect(
      items.find(
        (item) =>
          item.title === 'Leave Policy' && item.path === '/hr/leave-management-setting/leavePolicy'
      )
    ).toBeUndefined();
    expect(items.find((item) => item.title === 'Leave Types')).toBeUndefined();
    expect(
      items.find((item) => item.path === '/hr/leave-management-setting/leaveType')
    ).toBeUndefined();
  });
});

it('groups Reports and Templates under Reporting without changing grants', async () => {
  const { default: hrModule, hrPermissions } = await import('./hr-menus');
  const items = Object.values(hrModule()).flatMap((sections) =>
    sections.flatMap((section) => section.items)
  );
  const reporting = items.find((item) => item.title === 'Reporting');
  expect(reporting).toMatchObject({ path: '/hr/reports', permissionName: hrPermissions.reports });
  expect(
    reporting?.children?.map((item: any) => [item.title, item.path, item.permissionName])
  ).toEqual([
    ['Reports', '/hr/reports', hrPermissions.reports],
    ['Templates', '/hr/reports/templates', hrPermissions.reports],
  ]);
});
