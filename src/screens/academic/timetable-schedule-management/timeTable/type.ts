// Type for the remainingLectures state
export interface Subject {
  subject: string;
  name?: string;
  subjectName?: string;
  subjectCode?: string;
  code?: string;
  teacher?: string | null;
  teacherName?: string;
  room?: string | null;
  color?: string;
  subjectColor?: string;
  [key: string]: unknown; // Extendable if your subject object has more properties
}

export interface DayData {
  day: string;
  subjectColor: string;
  subjects: Subject[];
  colSpan?: number;
  electiveGroupName?: string;
  electiveGroupId?: string;
  electiveGroupColor?: string;
  class?: string;
  division?: string;
  isDisabled?: boolean;
  slotId?: string;
  slotType?: 'period' | 'break' | 'zed';
}

export interface DaySchedule {
  day: string;
  timeSlots: TimeSlotConfig[];
}

export interface TimeSlotConfig {
  id: string;
  startTime: string;
  endTime: string;
  slotType: 'period' | 'break';
  breakType?: string;
}

export interface TimetableSlot {
  startTime: string;
  endTime: string;
  isBreak: boolean;
  dayData: DayData[];
}

export type TSubjectGroup = {
  id: string;
  subjectName: string;
  subjectType: string;
  subjectColor: string;
  subjects: Subject[];
  allocateLectures: number;
  totalLectures: number;
};
