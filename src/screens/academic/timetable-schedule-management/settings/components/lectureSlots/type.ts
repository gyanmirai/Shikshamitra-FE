import type { Dayjs } from 'dayjs';

export interface ITimeSlot {
  id: string | number;
  startTime: Dayjs | null;
  endTime: Dayjs | null;
  slotType: string;
  breakType?: string; // Optional field for break type
}

export interface ICreateSlotsFormProps {
  open?: boolean;
  handleClose?: (e: unknown, isSubmit: boolean) => void;
  disabled?: boolean;
  isEdit?: boolean;
  data?: SlotRecord | null;
  onStateChange?: (state: { dirty: boolean; busy: boolean }) => void;
}

export interface ScheduledPeriod {
  id?: string;
  startTime?: string | null;
  endTime?: string | null;
  slotType: number | string;
  breakType?: number | string;
}

export interface SlotConfiguration {
  id?: string;
  activeDays: number[];
  weekRange: number[];
  fromDay: number;
  toDay: number;
  totalSlots: number;
  timeSlots: ScheduledPeriod[];
}

export interface SlotRecord {
  id?: string;
  standardId?: string;
  standardName?: string;
  previousStandardId?: string;
  shiftTimingLabel?: string;
  schoolHours?: string;
  status?: string;
  activeDays?: number[];
  slotConfigurations?: SlotConfiguration[];
  timeSlots?: ScheduledPeriod[];
  totalSlots?: number;
}
