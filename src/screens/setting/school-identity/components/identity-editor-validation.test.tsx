import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, screen, cleanup, waitFor, fireEvent } from '@testing-library/react';

import { IdentityEditor } from './identity-editor';

import type { IdentityProfile } from '../types';

const mutations = vi.hoisted(() => ({ save: vi.fn(), upload: vi.fn() }));
vi.mock('src/components/institute-field-formatting/use-institute-field-preview', () => ({
  useInstituteFieldPreview: () => undefined,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('src/redux/InstituteSetup/schoolIdentityApi', () => ({
  useUpdateSchoolIdentityMutation: () => [mutations.save, { isLoading: false }],
  useUploadSchoolIdentityAssetMutation: () => [mutations.upload, { isLoading: false }],
}));
vi.mock('./identity-preview', () => ({ IdentityPreviewButton: () => null }));
vi.mock('./identity-image-upload', () => ({
  IdentityImageUpload: ({
    actionLabel,
    fileName,
    onUpload,
    error,
  }: {
    actionLabel: string;
    fileName?: string;
    onUpload: (file: File) => void;
    error?: string;
  }) => (
    <>
      <button type="button" onClick={() => onUpload(new File(['image'], 'prepared-framed.png'))}>
        {actionLabel}
      </button>
      {fileName && <span>{fileName}</span>}
      {error && <span role="alert">{error}</span>}
    </>
  ),
}));
vi.mock('./identity-image', () => ({ IdentityImage: () => null }));

const profile: IdentityProfile = {
  concurrencyStamp: 'opened-version',
  canManage: true,
  canAccessSignature: true,
  choices: {
    logo: { mode: 0 },
    banner: { mode: 0 },
    signature: {
      mode: 1,
      assetId: 'saved-signature',
      principalName: 'School Principal',
      designation: 'Principal',
    },
  },
  effective: {},
};
const originalScroll = HTMLElement.prototype.scrollIntoView;
beforeEach(() => {
  vi.clearAllMocks();
  HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  HTMLElement.prototype.scrollIntoView = originalScroll;
});

function renderEditor(current = profile, close = vi.fn()) {
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <IdentityEditor profile={current} context={{}} onClose={close} />
    </ThemeProvider>
  );
}

async function setMode(label: string, mode: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  await act(async () => {
    fireEvent.click(screen.getByRole('option', { name: mode }));
  });
}

it.each([
  [/^Principal’s name/, 'Enter the principal’s name.'],
  [/^Designation/, 'Enter the designation.'],
] as const)('shows an inline required error for %s without saving', async (label, error) => {
  const close = vi.fn();
  renderEditor(profile, close);
  const input = screen.getByRole('textbox', { name: label });
  const form = input.closest('form');
  if (!form) throw new Error('Expected the school identity form.');
  expect(form).toHaveAttribute('novalidate');
  expect(input).toBeRequired();
  await act(async () => {
    fireEvent.change(input, { target: { value: '' } });
  });
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  fireEvent.submit(form);
  expect(await screen.findByText(error)).toBeVisible();
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(input).toHaveAccessibleDescription(error);
  await waitFor(() => expect(input).toHaveFocus());
  expect(input).toHaveValue('');
  expect(close).not.toHaveBeenCalled();
  expect(mutations.save).not.toHaveBeenCalled();
  expect(mutations.upload).not.toHaveBeenCalled();
});

it('keeps Submit disabled after uploading a custom signature until its signer is valid', async () => {
  renderEditor({ ...profile, choices: { ...profile.choices, signature: { mode: 0 } } });
  let finishUpload!: (asset: { id: string; fileName: string }) => void;
  mutations.upload.mockReturnValue({
    unwrap: () => new Promise((resolve) => {
      finishUpload = resolve;
    }),
  });
  const submit = screen.getByRole('button', { name: 'Submit' });
  await setMode('Principal’s signature setting', 'Use custom asset');
  expect(submit).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Upload signature' }));
  await act(async () => {
    finishUpload({ id: 'draft-signature', fileName: 'prepared-framed.png' });
  });
  expect(screen.getByText('prepared-framed.png')).toBeVisible();
  expect(submit).toBeDisabled();
  const principalName = screen.getByRole('textbox', { name: /^Principal’s name/ });
  await act(async () => {
    fireEvent.change(principalName, { target: { value: '   ' } });
  });
  expect(submit).toBeDisabled();
  await act(async () => {
    fireEvent.change(principalName, { target: { value: 'School Principal' } });
  });
  expect(submit).toBeEnabled();
  expect(mutations.save).not.toHaveBeenCalled();
});

it('restores a framed logo after switching modes and saves only the active selection', async () => {
  renderEditor();
  mutations.upload.mockReturnValue({
    unwrap: async () => ({ id: 'draft-logo', fileName: 'prepared-framed.png' }),
  });
  mutations.save.mockReturnValue({ unwrap: async () => ({}) });
  await setMode('School logo setting', 'Use custom asset');
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Upload logo' }));
  });
  expect(screen.getByText('prepared-framed.png')).toBeVisible();
  await setMode('School logo setting', 'Do not display');
  expect(screen.queryByText('prepared-framed.png')).not.toBeInTheDocument();
  await setMode('School logo setting', 'Use custom asset');
  expect(screen.getByText('prepared-framed.png')).toBeVisible();
  expect(mutations.upload).toHaveBeenCalledOnce();
  expect(mutations.save).not.toHaveBeenCalled();
  await setMode('School logo setting', 'Do not display');
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  });
  expect(mutations.save.mock.calls[0][0].choices.logo).toEqual({ mode: 2 });
});

it('retains edited signing details when restoring a custom signature', async () => {
  renderEditor();
  await act(async () => {
    fireEvent.change(screen.getByRole('textbox', { name: /^Principal’s name/ }), {
      target: { value: 'Acting Principal' },
    });
  });
  await setMode('Principal’s signature setting', 'No image configured');
  await setMode('Principal’s signature setting', 'Use custom asset');
  expect(screen.getByRole('button', { name: 'Replace signature' })).toBeVisible();
  expect(screen.getByRole('textbox', { name: /^Principal’s name/ })).toHaveValue('Acting Principal');
  expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
});

it('shows a missing upload error again only after another submit attempt following a mode change', async () => {
  renderEditor();
  const form = screen.getByRole('combobox', { name: 'School logo setting' }).closest('form');
  if (!form) throw new Error('Expected the school identity form.');
  await setMode('School logo setting', 'Use custom asset');
  await act(async () => {
    fireEvent.submit(form);
  });
  expect(screen.getByText('Upload the school logo.')).toBeVisible();

  await setMode('School logo setting', 'Do not display');
  await setMode('School logo setting', 'Use custom asset');
  expect(screen.queryByText('Upload the school logo.')).not.toBeInTheDocument();

  fireEvent.submit(form);
  expect(await screen.findByText('Upload the school logo.')).toBeVisible();
  expect(mutations.save).not.toHaveBeenCalled();
});
