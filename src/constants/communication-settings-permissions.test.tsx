import { it, expect, describe } from 'vitest';
import { communicationPath } from 'src/routes/paths';
import { fullSecurityNavData } from 'src/constants/navigation';
import { hasNavigationPermission } from 'src/utils/permissions';
import { getAffectedNodePermissionNames } from 'src/screens/security/role/account-settings-permissions';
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


it('exposes announcement role actions and requires both visibility and View', () => {
  const announcement = communicationModule[communicationPath][0].items.find(
    (item) => item.title === 'Announcements'
  );
  if (!announcement || !('requiredAllPermissions' in announcement)) throw new Error('Missing Announcements');
  const visibility = { name: communicationPermissions.announcement, isGranted: true };
  const view = { name: communicationPermissions.announcementView, isGranted: true };
  expect(hasNavigationPermission([visibility], announcement.permissionName, announcement.requiredAllPermissions)).toBe(false);
  expect(hasNavigationPermission([visibility, view], announcement.permissionName, announcement.requiredAllPermissions)).toBe(true);

  const communication = fullSecurityNavData().flatMap((group) => group.items)
    .find((item) => item.title === 'Communication');
  if (!communication) throw new Error('Missing Communication');
  const permissions = ['View', 'Add', 'Delete', 'Send', 'Approve'].map((action) => ({
    name: `Communication.Announcements.${action}`,
    displayName: action,
    isGranted: false,
    grantedProviders: [],
    allowedProviders: ['R', 'U'],
  }));
  const rows = actionMatrixRows(communication, {
    catalogue: { groups: [{ name: 'Communication', displayName: 'Communication', permissions }] },
    provider: { providerName: 'R', providerKey: 'teacher' },
    states: {},
  });
  const row = rows.find((item) => item.title === 'Announcements')!;
  expect(row.actions.find((action) => action.action === 'Add')?.names).toEqual([
    communicationPermissions.announcementAdd
  ]);
  expect(row.actions.find((action) => action.action === 'Send')).toMatchObject({ label: 'Publish only', names: [communicationPermissions.announcementSend] });
  expect(row.actions.find((action) => action.action === 'Delete')?.names).toEqual([communicationPermissions.announcementDelete]);
  expect(getAffectedNodePermissionNames(row.node, 'View', false, permissions)).toEqual(
    new Set(permissions.map(({ name }) => name))
  );
});

it('places the setup guide immediately after Settings and reuses exact View grants', () => {
  const entries = communicationModule[communicationPath][0].items;
  const settingsIndex = entries.findIndex((entry) => entry.title === 'Settings');
  const guide = entries[settingsIndex + 1];
  expect(guide).toMatchObject({ title: 'Setup guide', path: '/communication/setup' });
  const root = { name: communicationPermissions.root, isGranted: true };
  const settings = { name: communicationPermissions.settings.root, isGranted: true };
  const view = { name: communicationPermissions.settings.providerSettings, isGranted: true };
  const canNavigate = (grants: typeof root[]) => hasNavigationPermission(grants, guide.permissionName, guide.requiredAllPermissions);
  expect(canNavigate([root, settings, view])).toBe(true);
  expect(canNavigate([root, view])).toBe(false);
  expect(canNavigate([root, settings])).toBe(false);
  const security = fullSecurityNavData().flatMap((group) => group.items).find((item) => item.title === 'Communication');
  expect(security?.submodule?.some((item) => item.title === 'Setup guide')).toBe(false);
});
