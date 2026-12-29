import { it, expect, describe } from 'vitest';

import { resolveWidgetMetadata } from './dashboard-widget-metadata';

describe('dashboard widget metadata selection', () => {
  const entry = {
    owner: 'Academic',
    drilldownUrl: '/academic/dashboard',
    requiredPermissions: ['Academic.View'],
  };

  it('uses the registry for legacy payloads', () => {
    expect(resolveWidgetMetadata({ owner: 'Old', drilldownUrl: '/old' }, entry, true)).toEqual(
      entry
    );
  });

  it('keeps explicit empty permission lists and server ownership', () => {
    const widget = {
      owner: 'Student',
      requiredPermissions: [],
      drilldownUrl: '/student/dashboard',
    };
    expect(resolveWidgetMetadata(widget, entry, false)).toEqual(widget);
  });

  it.each([undefined, '//invalid.example', 'https://invalid.example'])(
    'never restores a registry link over a missing or unsafe server link (%s)',
    (drilldownUrl) => {
      expect(resolveWidgetMetadata({ drilldownUrl }, entry, false)).toStrictEqual({
        ...entry,
        drilldownUrl: undefined,
      });
    }
  );

  it('also sanitizes registry links on the legacy path', () => {
    expect(
      resolveWidgetMetadata(
        { drilldownUrl: undefined },
        { drilldownUrl: '//invalid.example' },
        true
      ).drilldownUrl
    ).toBeUndefined();
  });
});
