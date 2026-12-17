import { it, expect, describe } from 'vitest';
import { communicationPath } from 'src/routes/paths';
import { fullSecurityNavData } from 'src/constants/navigation';
import { hasNavigationPermission } from 'src/utils/permissions';
import { actionMatrixRows } from 'src/screens/security/role/permission-matrix-model';

import communicationModule, { communicationPermissions } from './comminication-menu';

it('omits Notification, History and Inbox from Communication and Security navigation', () => {
  const sidebar = communicationModule[communicationPath][0].items;
  const security = fullSecurityNavData()
    .flatMap((group) => group.items)
    .find((item) => item.title === 'Communication');

  expect(security?.submodule).toBeDefined();
  const titles = [...sidebar, ...(security?.submodule ?? [])].map((item) => item.title);
  for (const title of ['Notification', 'History', 'Inbox']) {
    expect(titles).not.toContain(title);
  }
});

describe('Communication settings navigation permissions', () => {
  it('lists Notification Channels alongside the existing catalog settings', () => {
    const settings = communicationModule[communicationPath][0].items.find(
      (entry) => entry.title === 'Settings'
    );

    expect(settings?.children?.map((entry) => entry.title)).toEqual([
      'Announcement Type',
      'Event Type',
      'Meeting Type',
      'Notification Channels',
    ]);
  });

  it('keeps Provider Settings available in Security', () => {
    const communication = fullSecurityNavData()
      .flatMap((group) => group.items)
      .find((item) => item.title === 'Communication');
    const settings = communication?.submodule?.find((item) => item.title === 'Settings');
    const provider = settings?.children?.find((item) => item.title === 'Provider Settings');

    if (!provider || !('permissionName' in provider)) {
      throw new Error('Provider Settings must have a permission in Security');
    }
    expect(provider.permissionName).toBe(communicationPermissions.settings.providerSettings);
  });

  it.each([
    ['Announcement Type', 'AnnouncementType'],
    ['Event Type', 'EventType'],
    ['Meeting Type', 'MeetingType'],
    ['Notification Channels', 'ProviderSettings'],
  ])('uses the %s View permission and both navigation ancestors', (title, scope) => {
    const entries = communicationModule[communicationPath][0].items;
    const settings = entries.find((entry) => entry.title === 'Settings');
    const feature = settings?.children?.find((entry) => entry.title === title);
    const root = { name: communicationPermissions.root, isGranted: true };
    const parent = { name: communicationPermissions.settings.root, isGranted: true };
    const view = { name: `Communication.Settings.${scope}.View`, isGranted: true };
    const add = { name: `Communication.Settings.${scope}.Add`, isGranted: true };
    const provider = {
      name: communicationPermissions.settings.providerSettings,
      isGranted: true,
    };

    if (!feature || !('requiredAllPermissions' in feature)) {
      throw new Error(`${title} must have explicit visibility requirements`);
    }
    expect(feature.permissionName).toBe(view.name);
    expect(feature.requiredAllPermissions).toEqual([root.name, parent.name]);
    expect(
      hasNavigationPermission(
        [root, parent, view],
        feature.permissionName,
        feature.requiredAllPermissions
      )
    ).toBe(true);
    const denied = [[view], [root, view], [parent, view], [root, parent, add]];
    if (scope !== 'ProviderSettings') denied.push([root, parent, provider]);
    denied.forEach((grants) => {
      expect(
        hasNavigationPermission(grants, feature.permissionName, feature.requiredAllPermissions)
      ).toBe(false);
    });
  });

  it('exposes independent View, Add/Update and Delete actions in Security', () => {
    const features = ['AnnouncementType', 'EventType', 'MeetingType'];
    const actions = ['View', 'Add', 'Delete'];
    const permissions = [...features, 'Priority'].flatMap((feature) =>
      actions.map((action) => ({
        name: `Communication.Settings.${feature}.${action}`,
        displayName: action,
        isGranted: false,
        grantedProviders: [],
        allowedProviders: ['R', 'U'],
      }))
    );
    const communication = fullSecurityNavData()
      .flatMap((group) => group.items)
      .find((item) => item.title === 'Communication');
    if (!communication) throw new Error('Communication must appear in Security navigation');
    const rows = actionMatrixRows(communication, {
      catalogue: { groups: [{ name: 'Communication', displayName: 'Communication', permissions }] },
      provider: { providerName: 'R', providerKey: 'teacher' },
      states: {},
    }).filter((row) => row.actions.length);

    expect(rows.map((row) => row.title)).toEqual([
      'Announcement Type',
      'Event Type',
      'Meeting Type',
    ]);
    rows.forEach((row, index) => {
      expect(row.actions.map(({ label }) => label)).toEqual(['View', 'Add/Update', 'Delete']);
      expect(row.actions.flatMap(({ names }) => names)).toEqual(
        actions.map((action) => `Communication.Settings.${features[index]}.${action}`)
      );
    });
  });
});
