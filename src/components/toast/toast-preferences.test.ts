import { it, expect, describe } from 'vitest';

import {
  getToastPresentation,
  resolveToastPosition,
  defaultToastPreferences,
  normalizeNotificationPreferences,
} from './toast-preferences';

describe('shared toast preferences', () => {
  it('uses the shared defaults when the server omits toast preferences', () => {
    expect(normalizeNotificationPreferences(JSON.parse('{"items":[],"totalCount":0}')))
      .toEqual(defaultToastPreferences);
  });

  it('keeps valid settings and falls back from invalid positions and button modes', () => {
    const response = JSON.parse(`{
      "toast": {"position": 123, "buttonMode": "cancel-only", "displayTimeMs": null},
      "notifications": {
        "error": {"presentation": "dialog", "dialogPosition": "top-start", "dialogButtonMode": "none"},
        "info": {"toastPosition": null, "toastDisplayTimeMs": 10000}
      }
    }`);
    expect(normalizeNotificationPreferences(response)).toEqual({
      ...defaultToastPreferences,
      buttonMode: 'cancel-only',
      displayTimeMs: null,
      error: { presentation: 'dialog', dialogPosition: 'top-start' },
      info: { toastDisplayTimeMs: 10000 },
    });
  });

  it('preserves bottom-right placement by default, mirrors in RTL and centers on phones', () => {
    expect(resolveToastPosition(defaultToastPreferences.position, 'ltr')).toBe('bottom-right');
    expect(resolveToastPosition('bottom-end', 'rtl')).toBe('bottom-left');
    expect(resolveToastPosition('top-start', 'rtl', true)).toBe('top-center');
  });

  it('keeps Middle center centered in either direction and on phones', () => {
    expect(resolveToastPosition('middle-center', 'ltr')).toBe('middle-center');
    expect(resolveToastPosition('middle-center', 'rtl', true)).toBe('middle-center');
  });

  it.each([
    ['none', false, false, true],
    ['ok-only', true, false, true],
    ['cancel-only', false, true, false],
    ['ok-and-cancel', true, true, false],
  ] as const)('uses the %s button configuration', (buttonMode, ok, cancel, close) => {
    const preferences = { ...defaultToastPreferences, buttonMode };
    expect(getToastPresentation(preferences, true)).toEqual({
      ok,
      cancel,
      close,
      showAction: ok,
      duration: ok ? Infinity : 5000,
    });
  });

  it('uses display time for acknowledgments and keeps a manual toast open', () => {
    expect(
      getToastPresentation({ ...defaultToastPreferences, displayTimeMs: 10000 }, false).duration
    ).toBe(10000);
    expect(
      getToastPresentation({ ...defaultToastPreferences, displayTimeMs: null }, false).duration
    ).toBe(Infinity);
  });
});
