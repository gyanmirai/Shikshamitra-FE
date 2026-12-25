import { it, vi, expect } from 'vitest';

import LmsGroupLayout from './(learning-management-system)/layout';
import QuizManagementLayout from './(examination)/quizManagement/layout';
import GradebookGroupLayout from './(gradebook-performance-tracking)/layout';
import ActivityDashboardLayout from './(groupManagement)/activityDashboard/layout';
import ActivityManagementLayout from './(groupManagement)/activityManagement/layout';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('Deferred route');
  },
}));

it.each([
  ['quiz', QuizManagementLayout],
  ['activity dashboard', ActivityDashboardLayout],
  ['activity management', ActivityManagementLayout],
  ['LMS', LmsGroupLayout],
  ['gradebook', GradebookGroupLayout],
] as const)('blocks the deferred %s screen before rendering mock data', (_name, layout) => {
  expect(() => layout()).toThrow('Deferred route');
});
