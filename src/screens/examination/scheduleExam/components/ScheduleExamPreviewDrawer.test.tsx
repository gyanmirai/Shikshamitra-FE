import { vi, it, expect, describe } from 'vitest';
import { render, screen } from '@testing-library/react';

import ScheduleExamPreviewDrawer from './ScheduleExamPreviewDrawer';

const { basicDetails, roomAssignments, state } = vi.hoisted(() => ({
  basicDetails: {
    id: 'exam',
    examName: 'Science daily test',
    standardId: 'standard-8',
    divisionIds: ['division-a', 'division-b'],
    subjectIds: ['science'],
  },
  roomAssignments: {
    subjects: [
      {
        subjectId: 'science',
        divisions: [
          { divisionId: 'division-b', roomIds: ['room-b'] },
          { divisionId: 'division-a', roomIds: ['room-a'] },
        ],
      },
    ],
    roomNames: { 'room-a': 'G-01', 'room-b': 'G-02' },
  },
  state: {
    auth: { permissions: [] },
    globalState: {
      currentMedium: {
        id: 'medium',
        educationMediumStages: [
          {
            standards: [
              {
                id: 'standard-8',
                name: 'Std 8',
                divisions: [
                  { id: 'division-b', name: '8-B' },
                  { id: 'division-a', name: '8-A' },
                ],
              },
            ],
          },
        ],
      },
    },
  },
}));

vi.mock('react-redux', () => ({ useSelector: (selector: any) => selector(state) }));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden="true" /> }));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ currentQueryAndMutation }: any) => currentQueryAndMutation(),
}));
vi.mock('src/redux/academicAPI/ExaminationApi/ScheduleExamApi/schedule-examApi', () => ({
  useGetExamBasicDetailsQuery: () => ({ currentData: basicDetails }),
  useGetExamRoomAssignmentsQuery: () => ({ currentData: roomAssignments }),
  useGetExamScheduleQuery: () => ({ currentData: { subjects: [] } }),
  useGetExamSubjectsQuery: () => ({
    currentData: [{ subjectId: 'science', subjectName: 'Science' }],
  }),
}));
vi.mock('src/redux/academicAPI/ExaminationApi/ScheduleExamApi/guided-seat-allocationApi', () => ({
  useGetSeatingPlanWorkspaceQuery: () => ({}),
}));
vi.mock('src/redux/academicAPI/ExaminationApi/examSetting/exam-type-api', () => ({
  useGetExaminationTypesQuery: () => ({}),
}));
vi.mock('src/redux/academicAPI/ExaminationApi/examSetting/grade-scalling-api', () => ({
  useGetGradeScalingsQuery: () => ({}),
}));

describe('exam preview division order', () => {
  it.each([
    { names: ['8-B', '8-A'], ids: ['division-a', 'division-b'] },
    { names: ['8-A', '8-B'], ids: ['division-b', 'division-a'] },
    { names: undefined, ids: ['division-b', 'division-a'] },
  ])('shows ascending division names from either response ($names, $ids)', ({ names, ids }) => {
    const originalIds = [...ids];
    const originalNames = names && [...names];
    basicDetails.divisionIds = ids;
    render(
      <ScheduleExamPreviewDrawer
        open
        exam={{ examId: 'exam', divisions: names }}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText('8-A, 8-B')).toBeInTheDocument();
    const divisionA = screen.getByText('8-A');
    const divisionB = screen.getByText('8-B');
    expect(divisionA.compareDocumentPosition(divisionB)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(divisionA.parentElement).toHaveTextContent('G-01');
    expect(divisionB.parentElement).toHaveTextContent('G-02');
    expect(basicDetails.divisionIds).toEqual(originalIds);
    expect(names).toEqual(originalNames);
  });
});
