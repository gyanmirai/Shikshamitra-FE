'use client';

import { createElement, useSyncExternalStore } from 'react';
import InitColorSchemeScript from '@mui/material/InitColorSchemeScript';
import { defaultSettings } from 'src/components/settings/config-settings';

export const schemeConfig = {
  modeStorageKey: 'theme-mode',
  defaultMode: defaultSettings.colorScheme,
};

const subscribe = () => () => {};
const getClientSnapshot = () => false;
const getServerSnapshot = () => true;

export function ColorSchemeScript() {
  // Preserve the script on the first hydration render. Its server-rendered copy
  // has already applied the saved mode, so client mounts can omit it.
  const isServerRender = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);

  return isServerRender ? createElement(InitColorSchemeScript, schemeConfig) : null;
}
