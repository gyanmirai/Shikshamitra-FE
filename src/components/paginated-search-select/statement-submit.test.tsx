import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';

import { PaginatedSearchSelect } from './paginated-search-select';

type Staff = { id: string; name: string };

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

async function setup(submitOnEnter = true, intercept = false) {
  const fetchOptions = vi.fn(async (query: string) => ({
    data: query ? [{ id: 'A', name: 'Ari' }] : [],
    hasMore: false,
  }));
  const select = vi.fn();
  const onKeyDown = vi.fn((event: React.KeyboardEvent) => {
    if (intercept) event.preventDefault();
  });
  const view = render(
    <PaginatedSearchSelect<Staff>
      label="Staff member"
      submitOnEnter={submitOnEnter}
      fetchOptions={fetchOptions}
      onChange={select}
      onKeyDown={onKeyDown}
      getOptionLabel={(staff) => staff.name}
    />
  );
  await act(async () => {});
  const input = screen.getByRole('combobox');
  fireEvent.focus(input);
  const type = (value: string) => fireEvent.change(input, { target: { value } });
  return { fetchOptions, input, onKeyDown, select, type, view };
}

it('submits the latest typing once and keeps highlighted selection on a fresh Enter', async () => {
  const { fetchOptions, input, select, type } = await setup();
  type('Ax');
  type('Ar');
  expect(fetchOptions).toHaveBeenCalledTimes(1);
  expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(false);
  expect(fetchOptions).toHaveBeenLastCalledWith('Ar', 1);
  await act(async () => vi.advanceTimersByTimeAsync(500));
  expect(fetchOptions).toHaveBeenCalledTimes(2);
  expect(screen.getByRole('option')).toHaveTextContent('Ari');
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  fireEvent.keyDown(input, { key: 'Enter', repeat: true });
  expect(select).not.toHaveBeenCalled();
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(select).toHaveBeenCalledTimes(1);
  expect(input).toHaveValue('Ari');
  fireEvent.click(input);
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(fetchOptions).toHaveBeenCalledTimes(2);
});

it('leaves short queries, composition, modifiers and a closed list alone', async () => {
  const { fetchOptions, input, type } = await setup();
  type('A');
  fireEvent.keyDown(input, { key: 'Enter' });
  type('Ar');
  [
    { isComposing: true },
    { keyCode: 229 },
    { ctrlKey: true },
    { shiftKey: true },
    { metaKey: true },
    { altKey: true },
    { repeat: true },
  ].forEach((extra) => {
    fireEvent.keyDown(input, { key: 'Enter', ...extra });
  });
  fireEvent.keyDown(input, { key: 'Escape' });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(fetchOptions).toHaveBeenCalledTimes(1);
  await act(async () => vi.advanceTimersByTimeAsync(400));
  expect(fetchOptions).toHaveBeenCalledTimes(2);
});

it('ignores late results after submitting a replacement, clearing or unmounting', async () => {
  const { fetchOptions, input, select, type, view } = await setup();
  const pending = () => {
    let finish!: () => void;
    fetchOptions.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () => resolve({ data: [{ id: 'B', name: 'Bea' }], hasMore: false });
        })
    );
    type('Be');
    fireEvent.keyDown(input, { key: 'Enter' });
    return finish;
  };

  const previous = pending();
  type('Ar');
  fireEvent.keyDown(input, { key: 'Enter' });
  await act(async () => previous());
  expect(screen.getByRole('option')).toHaveTextContent('Ari');
  const cleared = pending();
  type('');
  await act(async () => cleared());
  expect(screen.queryByRole('option')).not.toBeInTheDocument();
  const last = pending();
  view.unmount();
  await act(async () => last());
  expect(select).not.toHaveBeenCalled();
});

it.each([
  [false, false],
  [true, true],
])('preserves debounce for opt-in %s with consumer cancellation %s', async (submit, intercept) => {
  const { fetchOptions, input, onKeyDown, type } = await setup(submit, intercept);
  type('Ar');
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onKeyDown).toHaveBeenCalledTimes(1);
  expect(fetchOptions).toHaveBeenCalledTimes(1);
  await act(async () => vi.advanceTimersByTimeAsync(400));
  expect(fetchOptions).toHaveBeenLastCalledWith('Ar', 1);
});
