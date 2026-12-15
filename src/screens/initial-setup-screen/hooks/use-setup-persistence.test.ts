import type { InitialSetup } from 'src/redux/initial-setup/types';

import { vi, it, expect, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { useSetupPersistence } from './use-setup-persistence';

const { mutate } = vi.hoisted(() => ({ mutate: vi.fn() }));
vi.mock('src/redux/initial-setup/initial-setup-api', () => ({
  useSaveInitialSetupMutation: () => [mutate],
}));

const initial = {
  currentStep: 4,
  concurrencyStamp: 'original',
  draft: { yearName: 'Original' },
} as InitialSetup;
const draft = { ...initial.draft, yearName: 'Changed' };
const data = { requestId: 'staff-request' };

beforeEach(() => {
  mutate.mockReset();
});

it('flushes a changed draft before adding staff and uses the acknowledged stamp', async () => {
  mutate
    .mockReturnValueOnce({ unwrap: async () => ({ ...initial, draft, concurrencyStamp: 'draft' }) })
    .mockReturnValueOnce({ unwrap: async () => ({ ...initial, draft, concurrencyStamp: 'staff' }) });
  const { result } = renderHook(() => useSetupPersistence(initial));

  await act(async () => {
    await result.current.command('users', data, draft);
  });

  expect(mutate.mock.calls).toEqual([
    [{ action: 'draft', input: { draft, currentStep: 4, concurrencyStamp: 'original' } }],
    [{ action: 'users', input: { ...data, concurrencyStamp: 'draft' } }],
  ]);
});

it('keeps the draft conflict and does not add staff when the changed draft cannot be saved', async () => {
  mutate.mockReturnValueOnce({
    unwrap: () => Promise.reject(Object.assign(new Error('Conflict'), { status: 409 })),
  });
  const { result } = renderHook(() => useSetupPersistence(initial));

  await act(async () => {
    await expect(result.current.command('users', data, draft)).rejects.toMatchObject({
      status: 409,
    });
  });

  expect(mutate).toHaveBeenCalledOnce();
  expect(mutate).toHaveBeenCalledWith({
    action: 'draft',
    input: { draft, currentStep: 4, concurrencyStamp: 'original' },
  });
  expect(result.current.conflict).toBe(true);
});
