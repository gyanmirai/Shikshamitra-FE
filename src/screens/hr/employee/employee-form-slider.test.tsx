import type { ReactNode } from 'react';

import { screen } from '@testing-library/react';
import { vi, it, expect, beforeEach } from 'vitest';
import { renderWithProviders } from 'src/test/test-utils';

import { FormSlider } from './employee-form-slider';

const read = vi.hoisted(() => ({
  currentData: { revision: 'current', items: [], fatherDetails: { name: 'Saved' } },
  data: { revision: 'old', items: [], fatherDetails: { name: 'Old' } },
  isFetching: false,
  refetch: vi.fn(),
}));

vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ options }: { options: { skip: boolean } }) => (options.skip ? {} : read),
}));
vi.mock('src/components/scrollbar', () => ({
  Scrollbar: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('./employee-form-fields', () => ({ allFields: Array.from({ length: 8 }, () => []) }));
vi.mock('./employee-form-skeleton', () => ({ StepSkeleton: () => <span>Loading</span> }));

beforeEach(() => {
  read.currentData = { revision: 'current', items: [], fatherDetails: { name: 'Saved' } };
  read.isFetching = false;
});

it.each([
  [1, 'familyRevision'],
  [4, 'experienceRevision'],
] as const)(
  'initializes step %s from the settled read and keeps the original draft revision',
  (step, revision) => {
    const formik = { values: {}, resetForm: vi.fn() };
    const ready = vi.fn();
    const wizard = () => (
      <FormSlider
        step={step}
        formik={formik}
        editData={{ id: 'staff' }}
        onProfileReadyChange={ready}
      />
    );
    read.isFetching = true;
    const view = renderWithProviders(wizard());
    expect(formik.resetForm).not.toHaveBeenCalled();
    expect(ready).toHaveBeenLastCalledWith(null);
    read.isFetching = false;
    view.rerender(wizard());
    expect(formik.resetForm).toHaveBeenCalledWith({
      values: expect.objectContaining({ [revision]: 'current' }),
    });
    expect(ready).toHaveBeenLastCalledWith(step);
    read.currentData = { ...read.currentData, revision: 'other' };
    view.rerender(wizard());
    expect(formik.resetForm).toHaveBeenCalledTimes(1);
  }
);

it('prevents replacing a saved family when the version header is missing', () => {
  read.currentData.revision = '';
  const formik = { values: {}, resetForm: vi.fn() };
  const ready = vi.fn();
  renderWithProviders(
    <FormSlider step={1} formik={formik} editData={{ id: 'staff' }} onProfileReadyChange={ready} />
  );
  expect(formik.resetForm).not.toHaveBeenCalled();
  expect(ready).toHaveBeenLastCalledWith(null);
  expect(screen.getByRole('button', { name: 'Retry' })).toBeVisible();
});
