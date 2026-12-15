import { useFormik } from 'formik';
import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { addIcon } from '@iconify/react';
import auth from 'src/redux/auth/authSlice';
import { GlobalIcons } from 'src/utils/icons';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { shikshaMitraToast } from 'src/components/toast';
import { defaultSettings } from 'src/components/settings';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';
import { act, render, screen, within, cleanup, waitFor, fireEvent } from '@testing-library/react';

import { DocumentEditor } from './document-editor';
import { DocumentDetailsFields } from './document-details-fields';

import type { SchoolDocument, DocumentFormValues } from '../types';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

Object.values(GlobalIcons).forEach((icon) => addIcon(icon, { body: '<path />' }));
const theme = createTheme(defaultSettings);

const createStore = () =>
  configureStore({
    reducer: { auth, confirmPopup, [api.reducerPath]: api.reducer },
    preloadedState: {
      auth: {
        ...auth(undefined, { type: 'init' }),
        permissionsInitialized: true,
        permissions: [{ name: 'InstituteSetup.SchoolDocuments.View', isGranted: true }],
      },
    },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
let store: ReturnType<typeof createStore>;
beforeEach(() => {
  store = createStore();
  clearCachedAuthSession();
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(null)),
    http.get('*/api/app/institute-field-formatting/schoolDocuments', () =>
      HttpResponse.json({ fields: { name: 0, notes: 0 } })
    )
  );
});
afterEach(async () => {
  await act(async () => {
    cleanup();
    store.dispatch(api.util.resetApiState());
  });
  clearCachedAuthSession();
});

function DocumentFields({ editing = false }: { editing?: boolean }) {
  const formik = useFormik<DocumentFormValues>({
    initialValues: {
      name: editing ? 'existing CBSE approval' : '',
      notes: editing ? 'existing note' : '',
      category: 0,
      files: [],
      retainedFiles: [],
    },
    onSubmit: () => {},
  });
  return <DocumentDetailsFields formik={formik} isEditing={editing} />;
}

function setup(editing = false) {
  return render(
    <Provider store={store}>
      <DocumentFields editing={editing} />
    </Provider>
  );
}

it('preserves typed or pasted document names and notes for Default field formatting', async () => {
  setup();
  const name = screen.getByLabelText(/Document name/);
  const notes = screen.getByLabelText('Notes');
  fireEvent.change(name, { target: { value: 'division CBSE Approval' } });
  fireEvent.change(notes, { target: { value: '  approved by CBSE\nkeep PDF copy' } });
  expect(name).toHaveValue('division CBSE Approval');
  expect(notes).toHaveValue('  approved by CBSE\nkeep PDF copy');
  await waitFor(() => expect(screen.queryByText('Loading field format…')).not.toBeInTheDocument());
  fireEvent.change(name, { target: { value: '' } });
  expect(name).toHaveValue('');
});

it('leaves saved values unchanged when the edit form opens', () => {
  setup(true);
  expect(screen.getByLabelText(/Document name/)).toHaveValue('existing CBSE approval');
  expect(screen.getByLabelText('Notes')).toHaveValue('existing note');
});

it('shows the configured saved-value preview while preserving the entered text', async () => {
  mswServer.use(
    http.get('*/api/app/institute-field-formatting/schoolDocuments', () =>
      HttpResponse.json({ fields: { name: 4, notes: 1 } })
    )
  );
  setup();
  const name = screen.getByLabelText(/Document name/);
  fireEvent.change(name, { target: { value: 'school approval' } });
  expect(await screen.findByText('Will be saved as: SCHOOL APPROVAL')).toBeVisible();
  expect(name).toHaveValue('school approval');
});

function setupEditor(document?: SchoolDocument) {
  const close = vi.fn();
  render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <DocumentEditor document={document} canDelete onClose={close} />
      </ThemeProvider>
    </Provider>
  );
  const dialog = screen.getByRole('dialog');
  return { close, dialog: within(dialog), element: dialog, user: userEvent.setup() };
}

it('keeps Submit disabled after attaching a PDF until both document details are valid', async () => {
  const requests: FormData[] = [];
  mswServer.use(
    http.post('*/api/institute-setup/school-documents', async ({ request }) => {
      requests.push(await request.formData());
      return HttpResponse.json({ id: 'document-1' });
    })
  );
  const { close, dialog, element, user } = setupEditor();
  const submit = dialog.getByRole('button', { name: 'Submit' });
  expect(submit).toBeDisabled();

  fireEvent.change(element.querySelector<HTMLInputElement>('input[type="file"]')!, {
    target: { files: [new File(['%PDF-1.7'], 'approval.pdf', { type: 'application/pdf' })] },
  });
  expect(submit).toBeDisabled();
  expect(await dialog.findByText('Enter a document name.')).toBeVisible();
  expect(dialog.getByText('Select a category.')).toBeVisible();

  const name = dialog.getByLabelText(/Document name/);
  await user.type(name, '   ');
  expect(submit).toBeDisabled();
  await user.clear(name);
  await user.type(name, 'Approval');
  expect(submit).toBeDisabled();
  expect(dialog.getByText('Select a category.')).toBeVisible();
  expect(requests).toHaveLength(0);

  await user.click(dialog.getByRole('combobox', { name: /Category/ }));
  await user.click(await screen.findByRole('option', { name: 'Government Approval' }));
  await waitFor(() => expect(submit).toBeEnabled());
  await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
  await user.click(submit);
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(requests).toHaveLength(1);
  expect(requests[0].get('name')).toBe('Approval');
  expect(requests[0].get('category')).toBe('0');
  expect(requests[0].getAll('files')).toHaveLength(1);
});

it('shows every missing field when the native form receives a submit attempt', async () => {
  const create = vi.fn();
  mswServer.use(
    http.post('*/api/institute-setup/school-documents', () => {
      create();
      return HttpResponse.json({ id: 'document-1' });
    })
  );
  const { close, dialog, element } = setupEditor();
  expect(dialog.queryByText('Select a category.')).not.toBeInTheDocument();

  await act(async () => element.querySelector('form')!.requestSubmit());

  expect(await dialog.findByText('Enter a document name.')).toBeVisible();
  expect(dialog.getByText('Select a category.')).toBeVisible();
  expect(dialog.getAllByText('Attach at least one file.')).toHaveLength(1);
  expect(dialog.getByText('Attach at least one file.')).toBeVisible();
  expect(dialog.getByRole('button', { name: 'Submit' })).toBeDisabled();
  expect(create).not.toHaveBeenCalled();
  expect(close).not.toHaveBeenCalled();
});

it('uses the same readable size for new and retained attachments', async () => {
  const { dialog, element } = setupEditor({
    id: 'document-1',
    name: 'Existing approval',
    category: 0,
    notes: null,
    uploadedBy: 'staff',
    creationTime: '2026-10-21T10:00:00Z',
    concurrencyStamp: 'version-1',
    files: [{ id: 'file-1', fileName: 'approval.pdf', size: 900, contentType: 'application/pdf' }],
  });
  fireEvent.change(element.querySelector<HTMLInputElement>('input[type="file"]')!, {
    target: { files: [new File([new Uint8Array(900)], 'other.pdf', { type: 'application/pdf' })] },
  });
  await waitFor(() => expect(dialog.getAllByText('0.9 KB')).toHaveLength(2));
  expect(dialog.queryByText('0.00 MB')).not.toBeInTheDocument();
});

it('reports a rejected selection once inline and retains its valid attachments', async () => {
  const toast = vi.spyOn(shikshaMitraToast, 'error');
  const { dialog, element } = setupEditor();
  const input = element.querySelector<HTMLInputElement>('input[type="file"]')!;
  const valid = new File(['%PDF-1.7'], 'approval.pdf', { type: 'application/pdf' });
  try {
    fireEvent.change(input, {
      target: {
        files: [valid, ...['first.png', 'second.png'].map(
          (name) => new File([new Uint8Array(5 * 1024 * 1024 + 1)], name, { type: 'image/png' })
        )],
      },
    });
    expect(await dialog.findByText('File exceeds the 5 MB size limit.')).toBeVisible();
    expect(dialog.getAllByText('File exceeds the 5 MB size limit.')).toHaveLength(1);
    expect(dialog.getByText('approval.pdf')).toBeVisible();
    expect(toast).not.toHaveBeenCalled();

    fireEvent.change(input, {
      target: {
        files: Array.from({ length: 5 }, (_, index) =>
          new File(['%PDF-1.7'], `approval-${index}.pdf`, { type: 'application/pdf' })
        ),
      },
    });
    expect(await dialog.findByText('Attach no more than 5 files.')).toBeVisible();
    expect(dialog.getAllByText('Attach no more than 5 files.')).toHaveLength(1);
    expect(dialog.getByText('approval.pdf')).toBeVisible();
    expect(dialog.queryByText('approval-0.pdf')).not.toBeInTheDocument();
    expect(toast).not.toHaveBeenCalled();
  } finally {
    toast.mockRestore();
  }
});

it('allows an edit with a retained file and disables Submit after the last file is removed', async () => {
  const { dialog, user } = setupEditor({
    id: 'document-1',
    name: 'Existing approval',
    category: 0,
    notes: null,
    uploadedBy: 'staff',
    creationTime: '2026-10-21T10:00:00Z',
    concurrencyStamp: 'version-1',
    files: [{ id: 'file-1', fileName: 'approval.pdf', size: 8, contentType: 'application/pdf' }],
  });
  const submit = dialog.getByRole('button', { name: 'Submit' });
  expect(submit).toBeDisabled();
  await user.type(dialog.getByLabelText('Notes'), 'Updated notes');
  await waitFor(() => expect(submit).toBeEnabled());
  await user.click(dialog.getByRole('button', { name: 'Remove approval.pdf' }));
  await waitFor(() => expect(submit).toBeDisabled());
  expect(dialog.getByText('Attach at least one file.')).toBeVisible();
});
