import { vi, it, expect } from 'vitest';
import { act, waitFor, renderHook } from '@testing-library/react';

import { useCurriculumListDashboard } from './useCurriculumListDashboard';

const queries = vi.hoisted(() => ({
  classes: vi.fn(() => ({ data: { items: [{ id: 'class-id', name: 'UKG' }] } })),
  assignments: vi.fn(() => ({ data: undefined, isLoading: false })),
  publish: vi.fn(),
}));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('src/redux/class/classApi', () => ({ useGetClassLookupQuery: queries.classes }));
vi.mock('src/redux/academicAPI/CurriculumManagementApi/Subject-AssignmentApi.ts/subject-assignment-api', () => ({
  useGetSubjectAssignmentsQuery: queries.assignments,
  usePublishSubjectAssignmentMutation: () => [queries.publish],
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ currentQueryAndMutation }: { currentQueryAndMutation: () => unknown }) => currentQueryAndMutation(),
}));

it('initializes both curriculum class filters with the lookup ID and allows independent selection', async () => {
  const { result } = renderHook(() => useCurriculumListDashboard());
  await waitFor(() => {
    expect(result.current.classId).toBe('class-id');
    expect(result.current.classes).toBe('class-id');
  });
  act(() => result.current.setClasses('another-class-id'));
  expect(result.current.classes).toBe('another-class-id');
  expect(result.current.classId).toBe('class-id');
});
