import { vi, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { defaultSettings } from '../config-settings';
import { SettingsDrawerHost } from './settings-drawer-host';
import { SettingsProvider } from '../context/settings-provider';
import { useSettingsContext } from '../context/use-settings-context';

const drawerLoad = vi.hoisted(() => vi.fn());

vi.mock('./settings-drawer', async () => {
  drawerLoad();
  const { useState } = await import('react');
  const { useSettingsContext: useSettings } = await import('../context/use-settings-context');

  return {
    SettingsDrawer: () => {
      const { openDrawer, onCloseDrawer } = useSettings();
      const [draft, setDraft] = useState('');
      return openDrawer ? (
        <section role="dialog" aria-label="Settings">
          <input aria-label="Preview" value={draft} onChange={(event) => setDraft(event.target.value)} />
          <button type="button" onClick={onCloseDrawer}>Close settings</button>
        </section>
      ) : null;
    },
  };
});

function Workspace() {
  const { onToggleDrawer } = useSettingsContext();
  return <button type="button" onClick={onToggleDrawer}>Open settings</button>;
}

it('loads the optional settings drawer on first open and retains its instance on reopen', async () => {
  render(
    <SettingsProvider settings={defaultSettings}>
      <Workspace />
      <SettingsDrawerHost />
    </SettingsProvider>
  );
  expect(drawerLoad).not.toHaveBeenCalled();
  const open = screen.getByRole('button', { name: 'Open settings' });
  fireEvent.click(open);
  await screen.findByRole('dialog', { name: 'Settings' });
  expect(drawerLoad).toHaveBeenCalledOnce();
  fireEvent.change(screen.getByRole('textbox', { name: 'Preview' }), { target: { value: 'draft' } });
  fireEvent.click(screen.getByRole('button', { name: 'Close settings' }));
  expect(screen.queryByRole('dialog', { name: 'Settings' })).not.toBeInTheDocument();

  fireEvent.click(open);
  expect(screen.getByRole('textbox', { name: 'Preview' })).toHaveValue('draft');
  expect(drawerLoad).toHaveBeenCalledOnce();
});
