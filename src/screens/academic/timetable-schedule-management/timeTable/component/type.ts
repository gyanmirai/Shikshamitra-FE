import type { UseBooleanReturn } from 'src/hooks/use-boolean';

import type { DayData, TimetableSlot } from '../type';

export interface ITimeTableCellProps {
  timeSlot: string;
  day: string;
  slotData: DayData;
  isBreak: boolean;
  rowIndex: number;
  colIndex: number;
  item: TimetableSlot;
  colSpan?: number;
  onDrop?: (
    e: React.DragEvent<HTMLDivElement>,
    item: TimetableSlot,
    rowIndex: number,
    colIndex: number
  ) => void;
  onTeacherSelect?: (teacher: DayData, rowIndex: number, colIndex: number) => void;
  onRoomSelect?: (room: DayData, rowIndex: number, colIndex: number) => void;
  onDeleteSlot?: (rowIndex: number, colIndex: number) => void;
  showThreeDots?: boolean;
  isTeacherVisible?: boolean;
  isRoomVisible?: boolean;
  isClassVisible?: boolean;
  isDivisionVisible?: boolean;
  isDrag?: boolean;
}

export interface IAssignRoomProps {
  roomDialog: UseBooleanReturn;
  slotData: DayData;
  onRoomSelect: (value: DayData) => void;
  onClose?: (e: unknown, isSubmit: boolean) => void;
}

export interface IAssignTeacherProps {
  teacherDialog: UseBooleanReturn;
  slotData: DayData;
  onTeacherSelect: (value: DayData) => void;
  onClose?: (e: unknown, isSubmit: boolean) => void;
}

export interface ITimeTableView {
  timeTableData: TimetableSlot[];
  isTeacherVisible?: boolean;
  isRoomVisible?: boolean;
  isClassVisible?: boolean;
  isDivisionVisible?: boolean;
  isDrag?: boolean;
  onDrop?: (e: React.DragEvent, item: TimetableSlot, rowIndex: number, colIndex: number) => void;
  onTeacherSelect?: (
    updatedSlotData: DayData, // Contains the updated subjects array with teachers
    rowIndex: number,
    colIndex: number
  ) => void;
  onRoomSelect?: (
    updatedSlotData: DayData, // Contains the updated subjects array with rooms
    rowIndex: number,
    colIndex: number
  ) => void;
  // isDraggable: boolean;
  handleDeleteSlot?: (rowIndex: number, colIndex: number) => void;
  showThreeDots?: boolean;
  showCreateSlots?: boolean;
}
