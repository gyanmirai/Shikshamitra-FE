import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { createDocumentTestStore } from 'src/redux/student/admissions/document-test-fixture';

import { studentProfileAcademicApi } from './student-profile-academic-api';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

let store: ReturnType<typeof createDocumentTestStore>;

beforeEach(() => {
  clearCachedAuthSession();
  store = createDocumentTestStore();
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json({ accessToken: 'test-token' }))
  );
});

afterEach(() => {
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
});

const context = {
  studentId: 'student-1',
  academicYearId: 'past-year',
  placementKey: 'client-only',
};
const result = {
  studentId: context.studentId,
  academicYearId: context.academicYearId,
  availability: 'available',
};

it('reads a paged section with its exact profile year, search and filters', async () => {
  const response = { ...result, items: [], totalCount: 0, pageNumber: 2, pageSize: 10 };
  mswServer.use(
    http.get('*/api/students/records/student-1/academic/exams', ({ request }) => {
      expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({
        academicYearId: 'past-year',
        pageNumber: '2',
        pageSize: '10',
        status: 'completed',
        subjectId: 'subject-1',
        search: 'term',
      });
      return HttpResponse.json({ success: true, data: response });
    })
  );

  const request = store.dispatch(
    studentProfileAcademicApi.endpoints.getStudentProfileAcademicSection.initiate({
      ...context,
      section: 'exams',
      pageNumber: 2,
      pageSize: 10,
      status: 'completed',
      subjectId: 'subject-1',
      search: 'term',
    })
  );
  expect(await request.unwrap()).toEqual(response);
});

it('reads record details under the same student and academic year', async () => {
  const response = { ...result, item: { id: 'task-1', title: 'Read chapter 2' } };
  mswServer.use(
    http.get('*/api/students/records/student-1/academic/learning-tasks/task-1', ({ request }) => {
      expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({
        academicYearId: 'past-year',
      });
      return HttpResponse.json({ success: true, data: response });
    })
  );

  const request = store.dispatch(
    studentProfileAcademicApi.endpoints.getStudentProfileAcademicDetail.initiate({
      ...context,
      section: 'learning-tasks',
      recordId: 'task-1',
    })
  );
  expect(await request.unwrap()).toEqual(response);
});
