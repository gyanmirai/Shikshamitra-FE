import dayjs from 'dayjs';
import { shikshaMitraToast } from 'src/components/toast';
import { academicErrorText } from 'src/utils/academic-error';
import { useMemo, useState, useEffect, useCallback } from 'react';

import { defaultRequirements } from './direct-room-options';
import { type DirectRoomReservationDrawerProps } from './direct-room-options';
import { useRoomSchedule, useCreateRoomReservation } from '../roomAvailability.hooks';
import {
  toMinutes,
  generateReservationSlots,
  DEFAULT_SLOT_DURATION_MINUTES,
} from './directReservationSlots';

import type { ReservationRequirements } from '../types';

export function useDirectReservation({
  open,
  room,
  prefillDate,
  onClose,
  onSuccess,
}: DirectRoomReservationDrawerProps) {
  const [requirements, setRequirements] = useState<ReservationRequirements>({
    ...defaultRequirements,
  });
  const [, setValidationError] = useState('');
  const [slotDurationMinutes, setSlotDurationMinutes] = useState(DEFAULT_SLOT_DURATION_MINUTES);
  const [readyRoomId, setReadyRoomId] = useState<string | null>(null);
  const roomId = room?.roomId ?? null;

  // Wait for the drawer's room and prefilled date before starting the schedule request.
  const schedule = useRoomSchedule(
    open && readyRoomId === roomId ? readyRoomId : null,
    requirements.date
  );
  const createReservation = useCreateRoomReservation();

  const patchRequirements = useCallback((patch: Partial<ReservationRequirements>) => {
    setRequirements((prev) => ({ ...prev, ...patch }));
    // Clear field error for modified fields
    setFieldErrors((prev) => {
      const updated = { ...prev };
      Object.keys(patch).forEach((key) => {
        delete updated[key];
      });
      return updated;
    });
  }, []);

  // Initialize form when drawer opens
  useEffect(() => {
    if (open && roomId) {
      setRequirements({
        ...defaultRequirements,
        date: prefillDate || dayjs().format('YYYY-MM-DD'),
      });
      setReadyRoomId(roomId);
      setSlotDurationMinutes(DEFAULT_SLOT_DURATION_MINUTES);
      setValidationError('');
      setFieldErrors({});
    } else {
      setReadyRoomId(null);
    }
  }, [open, roomId, prefillDate]);

  const isStartTimeOutOfRange = useMemo(() => {
    if (!requirements.startTime) return false;
    const mins = toMinutes(requirements.startTime);
    return mins < 6 * 60 || requirements.startTime === '00:00';
  }, [requirements.startTime]);

  const isEndTimeOutOfRange = useMemo(() => {
    if (!requirements.endTime) return false;
    if (requirements.endTime === '00:00') return false;
    const mins = toMinutes(requirements.endTime);
    return mins < 6 * 60;
  }, [requirements.endTime]);

  const isTimeRangeInvalid = useMemo(() => {
    if (!requirements.startTime || !requirements.endTime) return false;
    if (isStartTimeOutOfRange || isEndTimeOutOfRange) return false;
    const startMins = toMinutes(requirements.startTime);
    const endMins = requirements.endTime === '00:00' ? 24 * 60 : toMinutes(requirements.endTime);
    return endMins <= startMins;
  }, [requirements.startTime, requirements.endTime, isStartTimeOutOfRange, isEndTimeOutOfRange]);

  const generatedSlots = useMemo(
    () => generateReservationSlots(schedule.data?.slots || [], slotDurationMinutes),
    [schedule.data?.slots, slotDurationMinutes]
  );
  const isScheduleLoading = open && (!readyRoomId || schedule.isLoading || schedule.isFetching);

  // Slot tiles are always derived from the Start/End Time fields, so typing a time
  // and clicking a tile stay in sync automatically instead of tracking selection separately.
  const overlappingSlotIndices = useMemo(() => {
    if (
      !requirements.startTime ||
      !requirements.endTime ||
      isTimeRangeInvalid ||
      isStartTimeOutOfRange ||
      isEndTimeOutOfRange
    )
      return [] as number[];
    const reqStart = toMinutes(requirements.startTime);
    const reqEnd = requirements.endTime === '00:00' ? 24 * 60 : toMinutes(requirements.endTime);
    const result: number[] = [];
    generatedSlots.forEach((slot, i) => {
      if (slot.startMinutes < reqEnd && slot.endMinutes > reqStart) result.push(i);
    });
    return result;
  }, [
    generatedSlots,
    requirements.startTime,
    requirements.endTime,
    isTimeRangeInvalid,
    isStartTimeOutOfRange,
    isEndTimeOutOfRange,
  ]);

  const overlappingConflictMinutes = useMemo(
    () =>
      overlappingSlotIndices.reduce(
        (total, index) => total + (generatedSlots[index]?.conflictMinutes || 0),
        0
      ),
    [generatedSlots, overlappingSlotIndices]
  );

  const conflictingSlot = useMemo(
    () =>
      overlappingSlotIndices
        .map((i) => generatedSlots[i])
        .find((slot) => slot?.conflictMinutes > 0),
    [generatedSlots, overlappingSlotIndices]
  );

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!requirements.reservationType) {
      errors.reservationType = 'Reservation type is required.';
    }
    if (!requirements.purpose || !requirements.purpose.trim()) {
      errors.purpose = 'Purpose is required.';
    }
    if (!requirements.date) {
      errors.date = 'Date is required.';
    }
    if (!requirements.startTime) {
      errors.startTime = 'Start time is required.';
    } else if (isStartTimeOutOfRange) {
      errors.startTime = 'Start time must be between 06:00 AM and 12:00 AM.';
    }

    if (!requirements.endTime) {
      errors.endTime = 'End time is required.';
    } else if (isEndTimeOutOfRange) {
      errors.endTime = 'End time must be between 06:00 AM and 12:00 AM.';
    } else if (isTimeRangeInvalid) {
      errors.endTime = 'End time must be after start time.';
    }

    if (requirements.isRecurring && requirements.recurringConfig?.repeatType === 'weekly') {
      if (
        !requirements.recurringConfig.repeatDays ||
        requirements.recurringConfig.repeatDays.length === 0
      ) {
        errors.repeatDays = 'Please select at least one day for weekly recurrence.';
      }
    }

    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      setValidationError('Please fix the validation errors below.');
      return false;
    }

    setValidationError('');
    return true;
  };

  const handleBook = async () => {
    if (!validateForm() || !room) return;
    try {
      // Direct booking creates the reservation
      const result = await createReservation.create({
        roomId: room.roomId,
        roomName: room.roomName,
        buildingName: room.buildingName,
        date: requirements.date,
        startTime: requirements.startTime,
        endTime: requirements.endTime,
        purpose: requirements.purpose,
        reservationType: requirements.reservationType || 'other',
        reservedFor: requirements.reservedFor,
        requestedBy: requirements.teacherName || 'Current User',
        teacherName: requirements.teacherName,
        subject: requirements.subject,
        remarks: requirements.remarks,
        isRecurring: requirements.isRecurring,
        recurringConfig: requirements.isRecurring
          ? {
              repeatType: requirements.recurringConfig?.repeatType || 'daily',
              repeatDays: requirements.recurringConfig?.repeatDays || [],
              untilDate: requirements.recurringConfig?.untilDate || requirements.date,
              excludeHolidays: requirements.recurringConfig?.excludeHolidays ?? true,
              excludeExamDays: requirements.recurringConfig?.excludeExamDays ?? false,
              skipConflictDates: requirements.recurringConfig?.skipConflictDates ?? false,
            }
          : undefined,
      });

      if (result) {
        shikshaMitraToast.success({
          message:
            result.status === 'pendingApproval'
              ? 'Reservation submitted for admin approval.'
              : 'Room reserved successfully!',
        });
        onSuccess?.(result);
        handleClose();
      }
    } catch (err: unknown) {
      const errorMsg =
        academicErrorText(err, 'data', 'error', 'message') || 'Failed to create reservation.';
      setValidationError(errorMsg);
    }
  };

  const handleClose = () => {
    setRequirements({ ...defaultRequirements });
    setSlotDurationMinutes(DEFAULT_SLOT_DURATION_MINUTES);
    setValidationError('');
    setFieldErrors({});
    onClose();
  };

  // Set time fields when clicking a slot. Selection highlighting is derived from
  // Start/End Time (see overlappingSlotIndices), so this only ever needs to update the times.
  const handleSelectSlot = (idx: number) => {
    const clickedSlot = generatedSlots[idx];
    if (!clickedSlot) return;

    const selectSingle = () => {
      patchRequirements({
        startTime: clickedSlot.startTime,
        endTime: clickedSlot.endTime,
      });
    };

    if (overlappingSlotIndices.length === 0) {
      selectSingle();
    } else if (overlappingSlotIndices.length === 1 && overlappingSlotIndices[0] === idx) {
      patchRequirements({ startTime: '', endTime: '' });
    } else if (overlappingSlotIndices.length === 1) {
      const firstIdx = overlappingSlotIndices[0];
      const start = Math.min(firstIdx, idx);
      const end = Math.max(firstIdx, idx);

      patchRequirements({
        startTime: generatedSlots[start].startTime,
        endTime: generatedSlots[end].endTime,
      });
      shikshaMitraToast.success({
        message: `Selected range: ${generatedSlots[start].time.split('-')[0]} to ${
          generatedSlots[end].time.split('-')[1]
        }`,
      });
    } else {
      selectSingle();
    }
  };
  return {
    open,
    room,
    onClose,
    requirements,
    slotDurationMinutes,
    setSlotDurationMinutes,
    schedule,
    createReservation,
    patchRequirements,
    isStartTimeOutOfRange,
    isEndTimeOutOfRange,
    isTimeRangeInvalid,
    generatedSlots,
    isScheduleLoading,
    overlappingSlotIndices,
    overlappingConflictMinutes,
    conflictingSlot,
    fieldErrors,
    handleBook,
    handleClose,
    handleSelectSlot,
  };
}
