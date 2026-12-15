import { mswServer } from 'src/test/mswServer';
import { http, delay, HttpResponse } from 'msw';
import { it, vi, expect, describe } from 'vitest';
import userEvent from '@testing-library/user-event';
import { act, screen, waitFor } from '@testing-library/react';

import {
  firstRevision,
  secondRevision,
  savedPayloads,
  renderAcademicPermission as renderDialog,
} from './academic-permission.test.support';

const renderAcademicPermission = () => ({ ...renderDialog(), user: userEvent.setup() });

describe('academic permission states', () => {
  it('explains when no academic years are available', async () => {
    mswServer.use(http.get('*/api/app/academic-year', () => HttpResponse.json({ items: [] })));
    renderAcademicPermission();
    expect(await screen.findByText(/No academic years are available/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  });

  it('keeps the selector visible while access controls load', async () => {
    mswServer.use(
      http.get('*/api/app/user-scope/manual-academic-scope', async () => {
        await delay(200);
        return HttpResponse.json({ scopes: [], revision: firstRevision });
      })
    );
    renderAcademicPermission();
    expect(
      await screen.findByRole('progressbar', { name: 'Loading academic access controls' })
    ).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Academic year' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    await screen.findByRole('checkbox', { name: 'Access to CBSE' });
  });

  it('blocks saving after a hierarchy failure and recovers with retry', async () => {
    mswServer.use(
      http.get('*/api/app/user-scope/manual-academic-scope', () =>
        HttpResponse.json({}, { status: 503 })
      )
    );
    const { user } = renderAcademicPermission();
    expect(
      await screen.findByText(/Academic access controls could not be loaded/)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    mswServer.use(
      http.get('*/api/app/user-scope/manual-academic-scope', () =>
        HttpResponse.json({ scopes: [], revision: firstRevision })
      )
    );
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('checkbox', { name: 'Access to CBSE' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  });

  it('locks year, close, cancel and checkboxes while saving and retains changes after failure', async () => {
    mswServer.use(
      http.put('*/api/app/user-scope/manual-academic-scope', async () => {
        await delay(250);
        return HttpResponse.json({}, { status: 503 });
      })
    );
    const { user, onClose } = renderAcademicPermission();
    await user.click(await screen.findByRole('checkbox', { name: 'Access to CBSE' }));
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled());
    expect(screen.getByRole('combobox', { name: 'Academic year' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.getByRole('button', { name: 'close' })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'Access to CBSE' })).toBeDisabled();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled());
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('checkbox', { name: 'Access to CBSE' })).toBeChecked();
  });

  it('requires confirmation before cancelling unsaved access changes', async () => {
    const { user, onClose } = renderAcademicPermission();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    await user.click(await screen.findByRole('checkbox', { name: 'Access to CBSE' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).not.toHaveBeenCalled();
  });
});

it('keeps the selected draft when the server rejects an old revision', async () => {
  mswServer.use(
    http.put('*/api/app/user-scope/manual-academic-scope', async ({ request }) => {
      savedPayloads.push(await request.json());
      return HttpResponse.json(
        { error: { code: 'UserScope:ManualAcademicScopeChanged' } },
        { status: 409 }
      );
    })
  );
  const { user, onClose } = renderAcademicPermission();
  const board = await screen.findByRole('checkbox', { name: 'Access to CBSE' });
  await user.click(board);
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByText(/changed after you opened this dialog/)).toBeVisible();
  expect(board).toBeChecked();
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  expect(onClose).not.toHaveBeenCalled();
  expect(savedPayloads).toEqual([expect.objectContaining({ expectedRevision: firstRevision })]);

  mswServer.use(
    http.get('*/api/app/user-scope/manual-academic-scope', () =>
      HttpResponse.json({ scopes: [], revision: secondRevision })
    )
  );
  await user.click(screen.getByRole('button', { name: 'Reload assignments' }));
  expect(await screen.findByRole('checkbox', { name: 'Access to CBSE' })).not.toBeChecked();
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
});

it('requires a valid revision and never submits a missing revision', async () => {
  mswServer.use(
    http.get('*/api/app/user-scope/manual-academic-scope', () => HttpResponse.json({ scopes: [] }))
  );
  renderAcademicPermission();
  expect(await screen.findByText(/Academic access controls could not be loaded/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  expect(savedPayloads).toEqual([]);
});

it('shows direct scope in read-only mode when Bulk Assign is unavailable', async () => {
  mswServer.use(
    http.get('*/api/app/user-scope/manual-academic-scope', () =>
      HttpResponse.json({ scopes: [{ educationBoardId: 'board-1' }], revision: firstRevision })
    )
  );
  const { onClose } = renderDialog('year-1', false);
  const board = await screen.findByRole('checkbox', { name: 'Access to CBSE' });
  expect(board).toBeChecked();
  expect(board).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /^Close$/ }));
  expect(onClose).toHaveBeenCalledOnce();
});

it('withholds assignment editing when the current grants are revoked during the read', async () => {
  mswServer.use(
    http.get('*/api/app/user-scope/manual-academic-scope', async () => {
      await delay(150);
      return HttpResponse.json({ scopes: [], revision: firstRevision });
    })
  );
  const { store } = renderAcademicPermission();
  await screen.findByRole('progressbar', { name: 'Loading academic access controls' });
  act(() => {
    store.dispatch({ type: 'test/revokeScope' });
  });
  expect(screen.getByText(/current access/)).toBeVisible();
  expect(screen.queryByRole('checkbox', { name: 'Access to CBSE' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
  expect(savedPayloads).toEqual([]);
});
