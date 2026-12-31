import dayjs from 'dayjs';

import type { DaySchedule , TimetableSlot, TSubjectGroup } from './type';

export const subjectGroupsData: TSubjectGroup[] = [
  {
    subjectName: 'Tech & Fitness Group',
    subjectColor: '#1e88e5',
    allocateLectures: 5,
    totalLectures: 5,
    subjectType: 'Elective',
    subjects: [
      {
        subject: 'Computer',
        teachers: ['Mr. Rao', 'Ms. Patel'],
        subjectCode: 'CS-12',
      },
      {
        subject: 'Physical Training',
        teachers: ['Coach Vivek'],
        subjectCode: 'PE-12',
      },
    ],
    id: '1',
  },
  {
    subjectName: 'Language Enrichment Group',
    subjectColor: '#ab47bc',
    allocateLectures: 6,
    totalLectures: 6,
    subjectType: 'Elective',
    subjects: [
      {
        subject: 'Hindi',
        teachers: ['Mr. Mehta'],
        subjectCode: 'HIN-12',
      },
      {
        subject: 'Sanskrit',
        teachers: ['Ms. Sharma'],
        subjectCode: 'SAN-12',
      },
    ],
    id: '2',
  },
  {
    subjectName: 'Mathematics',
    subjectColor: '#ffb300',
    allocateLectures: 7,
    totalLectures: 7,
    subjectType: 'Core',
    subjects: [
      {
        subject: 'Mathematics',
        teachers: ['Mr. Mathur'],
        subjectCode: 'MATH-10',
      },
    ],
    id: '3',
  },
  {
    subjectName: 'Science',
    subjectColor: '#00acc1',
    allocateLectures: 6,
    totalLectures: 6,
    subjectType: 'Core',
    subjects: [
      {
        subject: 'Science',
        teachers: ['Mrs. Rao'],
        subjectCode: 'SCI-12',
      },
    ],
    id: '4',
  },
  {
    subjectName: 'Social Science',
    subjectColor: '#8d6e63',
    allocateLectures: 6,
    totalLectures: 6,
    subjectType: 'Core',
    subjects: [
      {
        subject: 'Social Science',
        teachers: ['Mr. Desai'],
        subjectCode: 'SOC-12',
      },
    ],
    id: '5',
  },
  {
    subjectName: 'Gujarati',
    subjectColor: '#43a047',
    allocateLectures: 5,
    totalLectures: 5,
    subjectType: 'Core',
    subjects: [
      {
        subject: 'Gujarati',
        teachers: ['Ms. Trivedi'],
        subjectCode: 'GUJ-12',
      },
    ],
    id: '6',
  },
  {
    subjectName: 'English',
    subjectColor: '#3949ab',
    allocateLectures: 6,
    totalLectures: 6,
    subjectType: 'Core',
    subjects: [
      {
        subject: 'English',
        teachers: ['Ms. Wilson'],
        subjectCode: 'ENG-12',
      },
    ],
    id: '7',
  },
];

const mockDayScheduleData: DaySchedule[] = [
  {
    day: 'Mon',
    timeSlots: [
      { id: '0', startTime: '08:00', endTime: '08:40', slotType: 'period' },
      {
        id: '1',
        startTime: '08:40',
        endTime: '09:20',
        slotType: 'break',
        breakType: 'short',
      },
      { id: '2', startTime: '09:20', endTime: '10:10', slotType: 'period' },
      { id: '3', startTime: '10:10', endTime: '10:50', slotType: 'period' },
      { id: '4', startTime: '10:50', endTime: '11:30', slotType: 'period' },
      {
        id: '5',
        startTime: '11:30',
        endTime: '12:00',
        slotType: 'break',
        breakType: 'lunch',
      },
      { id: '6', startTime: '12:00', endTime: '12:30', slotType: 'period' },
    ],
  },
  {
    day: 'Tue',
    timeSlots: [
      { id: '0', startTime: '07:00', endTime: '08:40', slotType: 'period' },
      { id: '1', startTime: '08:40', endTime: '09:20', slotType: 'period' },
      {
        id: '2',
        startTime: '09:20',
        endTime: '09:30',
        slotType: 'break',
        breakType: 'short',
      },
      { id: '3', startTime: '09:30', endTime: '10:10', slotType: 'period' },
      { id: '4', startTime: '10:10', endTime: '10:50', slotType: 'period' },
      { id: '5', startTime: '10:50', endTime: '11:30', slotType: 'period' },
      {
        id: '6',
        startTime: '11:30',
        endTime: '12:00',
        slotType: 'break',
        breakType: 'lunch',
      },
      { id: '7', startTime: '12:00', endTime: '12:30', slotType: 'period' },
    ],
  },
  {
    day: 'Wed',
    timeSlots: [
      { id: '1', startTime: '08:40', endTime: '09:20', slotType: 'period' },
      {
        id: '2',
        startTime: '09:20',
        endTime: '09:30',
        slotType: 'break',
        breakType: 'short',
      },
      { id: '3', startTime: '09:30', endTime: '10:10', slotType: 'period' },
      { id: '4', startTime: '10:10', endTime: '10:50', slotType: 'period' },
      { id: '5', startTime: '10:50', endTime: '11:30', slotType: 'period' },
      {
        id: '6',
        startTime: '11:30',
        endTime: '12:00',
        slotType: 'break',
        breakType: 'lunch',
      },
      { id: '7', startTime: '12:00', endTime: '12:30', slotType: 'period' },
    ],
  },
  {
    day: 'Thu',
    timeSlots: [
      { id: '0', startTime: '07:00', endTime: '08:40', slotType: 'period' },
      { id: '1', startTime: '08:40', endTime: '09:20', slotType: 'period' },
      {
        id: '2',
        startTime: '09:20',
        endTime: '09:30',
        slotType: 'break',
        breakType: 'short',
      },
      { id: '3', startTime: '09:30', endTime: '10:10', slotType: 'period' },
      { id: '4', startTime: '10:10', endTime: '10:50', slotType: 'period' },
      { id: '5', startTime: '10:50', endTime: '11:30', slotType: 'period' },
      {
        id: '6',
        startTime: '11:30',
        endTime: '12:00',
        slotType: 'break',
        breakType: 'lunch',
      },
      { id: '7', startTime: '12:00', endTime: '12:30', slotType: 'period' },
    ],
  },
  {
    day: 'Fri',
    timeSlots: [
      { id: '0', startTime: '07:00', endTime: '08:40', slotType: 'period' },
      { id: '1', startTime: '08:40', endTime: '09:20', slotType: 'period' },
      {
        id: '2',
        startTime: '09:20',
        endTime: '09:30',
        slotType: 'break',
        breakType: 'short',
      },
      { id: '3', startTime: '09:30', endTime: '10:10', slotType: 'period' },
      { id: '4', startTime: '10:10', endTime: '10:50', slotType: 'period' },
      { id: '5', startTime: '10:50', endTime: '11:30', slotType: 'period' },
      {
        id: '6',
        startTime: '11:30',
        endTime: '12:00',
        slotType: 'break',
        breakType: 'lunch',
      },
      { id: '7', startTime: '12:00', endTime: '12:30', slotType: 'period' },
    ],
  },
  {
    day: 'Sat',
    timeSlots: [
      { id: '0', startTime: '07:00', endTime: '08:40', slotType: 'period' },
      { id: '1', startTime: '08:40', endTime: '09:20', slotType: 'period' },
      {
        id: '2',
        startTime: '09:20',
        endTime: '09:30',
        slotType: 'break',
        breakType: 'short',
      },
      { id: '3', startTime: '09:30', endTime: '10:10', slotType: 'period' },
      { id: '4', startTime: '10:10', endTime: '10:50', slotType: 'period' },
    ],
  },
];

const transformScheduleToGrid = (scheduleData: DaySchedule[]): TimetableSlot[] => {
  const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  // 1. Fixed Time Range: 08:00 AM to 04:00 PM (16:00)
  const minTime = dayjs('08:00', 'HH:mm');
  const maxTime = dayjs('16:00', 'HH:mm');

  // 2. Generate 30-min slots from Min to Max
  const gridSlots: TimetableSlot[] = [];
  let currentTime = minTime;

  while (currentTime.isBefore(maxTime)) {
    const slotStart = currentTime;
    const slotEnd = currentTime.add(30, 'minute');

    const dayData = weekDays.map((day) => {
      const daySchedule = scheduleData.find((d) => d.day === day);
      // Find if any slot in this day OVERLAPS with current grid slot
      // Overlap: (ScheduleStart < GridEnd) && (ScheduleEnd > GridStart)
      const overlappingSlot = daySchedule?.timeSlots.find((s) => {
        const sStart = dayjs(s.startTime, 'HH:mm');
        const sEnd = dayjs(s.endTime, 'HH:mm');
        return sStart.isBefore(slotEnd) && sEnd.isAfter(slotStart);
      });

      let slotType: 'period' | 'break' | 'zed' = 'zed';
      let isDisabled = true;
      let slotId;

      if (overlappingSlot) {
        slotId = overlappingSlot.id;
        if (overlappingSlot.slotType === 'break') {
          slotType = 'break';
          isDisabled = false; // Break is "enabled" in terms of existence, but handled specifically in UI
        } else {
          slotType = 'period';
          isDisabled = false; // Lecture slot is enabled
        }
      }

      return {
        day,
        subjectColor: '',
        subjects: [],
        isDisabled,
        slotId,
        slotType,
      };
    });

    gridSlots.push({
      startTime: slotStart.format('hh:mm A'),
      endTime: slotEnd.format('hh:mm A'),
      isBreak: false,
      dayData,
    });

    currentTime = slotEnd;
  }

  return gridSlots;
};

export const timetableData: TimetableSlot[] = transformScheduleToGrid(mockDayScheduleData);
