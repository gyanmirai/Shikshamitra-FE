import { vi, it, expect, describe } from 'vitest';
import { screen, render, fireEvent } from '@testing-library/react';

import { ScheduleExamSeatingSection } from './ScheduleExamSeatingSection';

vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden="true" /> }));

const subjects = [
  { subjectId: 'gujarati', subjectName: 'Gujarati' },
  { subjectId: 'english', subjectName: 'English' },
  { subjectId: 'elective', subjectName: 'French', groupName: 'Languages' },
];
const divisions = [
  { id: 'a', name: '8-A' },
  { id: 'b', name: '8-B' },
];
const props = {
  subjects,
  divisions,
  roomDetails: {
    gujarati: {
      a: { roomIds: ['room1', 'room2'], capacity: 50 },
      b: { roomIds: ['room3'], capacity: 25 },
    },
    english: { a: { roomIds: ['room3'], capacity: 25 } },
  },
  roomNames: { room1: 'Room 101', room2: 'Room 102', room3: 'Library' },
  roomError: false,
  retryRooms: vi.fn(),
  seating: {
    examId: 'exam',
    isPublished: false,
    isReadyToPublish: true,
    canResetDraft: true,
    totalSubjectCount: 2,
    plannedSubjectCount: 2,
    totalPlanCount: 1,
    readyPlanCount: 1,
    totalStudentSeats: 75,
    allocatedStudentSeats: 75,
    blockers: [],
    warnings: [],
  },
  seatingLoading: false,
  seatingError: false,
  canViewSeating: true,
  retrySeating: vi.fn(),
};

describe('exam seating details', () => {
  it('displays assigned rooms by subject and division, including missing assignments', () => {
    render(<ScheduleExamSeatingSection {...props} />);
    expect(screen.getByText('Ready to publish')).toBeInTheDocument();
    expect(screen.getByText('75 of 75 seats allocated')).toBeInTheDocument();
    expect(screen.getByText('Partially assigned')).toBeInTheDocument();
    expect(screen.getByText('3 of 4 subject–division assignments have rooms.')).toBeInTheDocument();
    expect(screen.getByText('Room 101')).toBeInTheDocument();
    expect(screen.getByText('Room 102')).toBeInTheDocument();
    expect(screen.getAllByText('8-B')).toHaveLength(2);
    expect(screen.getByText('Not assigned')).toBeInTheDocument();
    expect(screen.queryByText('French')).not.toBeInTheDocument();
  });

  it('keeps a seating failure separate from saved room assignments and allows retry', () => {
    render(<ScheduleExamSeatingSection {...props} seatingError roomError />);
    expect(screen.queryByText('Ready to publish')).not.toBeInTheDocument();
    expect(screen.queryByText('Partially assigned')).not.toBeInTheDocument();
    expect(screen.getByText('Seating status could not be loaded.')).toBeInTheDocument();
    expect(screen.getByText('Room assignments could not be loaded.')).toBeInTheDocument();
    const retries = screen.getAllByRole('button', { name: 'Try again' });
    retries.forEach((button) => fireEvent.click(button));
    expect(props.retrySeating).toHaveBeenCalledOnce();
    expect(props.retryRooms).toHaveBeenCalledOnce();
  });

  it('shows unpublished seating and no room assignments without implying readiness', () => {
    render(
      <ScheduleExamSeatingSection
        {...props}
        roomDetails={{}}
        seating={{
          ...props.seating,
          isReadyToPublish: false,
          totalPlanCount: 0,
          totalStudentSeats: 0,
          allocatedStudentSeats: 0,
        }}
      />
    );
    expect(screen.getByText('Not started')).toBeInTheDocument();
    expect(screen.getByText('0 of 4 subject–division assignments have rooms.')).toBeInTheDocument();
  });
});
