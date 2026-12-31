import dayjs from 'dayjs';
import { useSession } from 'next-auth/react';
import { shikshaMitraToast } from 'src/components/toast';
import { academicErrorText } from 'src/utils/academic-error';
import { useMemo, useState, useEffect, useCallback } from 'react';
import { useAcademicDiscardGuard } from 'src/screens/academic/components/useAcademicDiscardGuard';

import { useRoomSuggestions, useCreateRoomReservation } from '../roomAvailability.hooks';
import { defaultRequirements, type SmartRoomReservationDrawerProps } from './smart-room-options';
import {
  validateRoomSearchRequirements,
  validateRoomBookingRequirements,
} from '../services/roomSuggestionSearch';
import {
  filterRoomSuggestions,
  ALL_ROOM_FILTER_VALUE,
  getRoomSuggestionFilterOptions,
  hasActiveRoomSuggestionFilters,
  DEFAULT_ROOM_SUGGESTION_FILTERS,
} from '../services/roomSuggestionFilters';

import type { SuggestedRoom, ReservationRequirements } from '../types';
import type { RoomSuggestionFilters } from '../services/roomSuggestionFilters';

export function useSmartReservation({
  open,
  prefilledRoom,
  prefillDate,
  onClose,
  onSuccess,
}: SmartRoomReservationDrawerProps) {
  const { data: session } = useSession();
  const userRoles =
    (session as typeof session & { profile?: { role?: string | string[] } })?.profile?.role || [];
  const rolesList = Array.isArray(userRoles) ? userRoles : [userRoles];
  const isAdmin = rolesList.some(
    (r: string) => r.toLowerCase() === 'administrator' || r.toLowerCase() === 'admin'
  );

  const [requirements, setRequirements] = useState<ReservationRequirements>({
    ...defaultRequirements,
  });
  const [baseline, setBaseline] = useState<ReservationRequirements>({ ...defaultRequirements });
  const [searched, setSearched] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [bookingRoomId, setBookingRoomId] = useState<string | null>(null);
  const [resultFilters, setResultFilters] = useState<RoomSuggestionFilters>({
    ...DEFAULT_ROOM_SUGGESTION_FILTERS,
  });

  const suggestions = useRoomSuggestions();
  const { suggest } = suggestions;
  const createReservation = useCreateRoomReservation();

  const discardGuard = useAcademicDiscardGuard(
    open && JSON.stringify(requirements) !== JSON.stringify(baseline),
    Boolean(bookingRoomId)
  );

  const buildingOptions = useMemo(
    () => getRoomSuggestionFilterOptions(suggestions.data, 'buildingName'),
    [suggestions.data]
  );
  const roomsInSelectedBuilding = useMemo(
    () =>
      resultFilters.building === ALL_ROOM_FILTER_VALUE
        ? suggestions.data
        : suggestions.data.filter((room) => room.buildingName === resultFilters.building),
    [resultFilters.building, suggestions.data]
  );
  const floorOptions = useMemo(
    () => getRoomSuggestionFilterOptions(roomsInSelectedBuilding, 'floorName'),
    [roomsInSelectedBuilding]
  );
  const filteredSuggestions = useMemo(
    () => filterRoomSuggestions(suggestions.data, resultFilters),
    [resultFilters, suggestions.data]
  );
  const hasResultFilters = hasActiveRoomSuggestionFilters(resultFilters);

  const patchRequirements = useCallback((patch: Partial<ReservationRequirements>) => {
    setRequirements((prev) => ({ ...prev, ...patch }));
    setFieldErrors((prev) => {
      const updated = { ...prev };
      Object.keys(patch).forEach((key) => {
        delete updated[key];
      });
      return updated;
    });
  }, []);

  const patchResultFilters = useCallback((patch: Partial<RoomSuggestionFilters>) => {
    setResultFilters((previous) => ({ ...previous, ...patch }));
  }, []);

  const clearResultFilters = useCallback(() => {
    setResultFilters({ ...DEFAULT_ROOM_SUGGESTION_FILTERS });
  }, []);

  // Auto-search if a prefilled room is provided
  useEffect(() => {
    if (open) {
      if (prefilledRoom) {
        const reqs = {
          ...defaultRequirements,
          selectedRoomId: prefilledRoom.roomId,
          date: prefillDate || dayjs().format('YYYY-MM-DD'),
        };
        setRequirements(reqs);
        setBaseline(reqs);
        suggest(reqs);
        setSearched(true);
      } else {
        const reqs = { ...defaultRequirements, date: prefillDate || dayjs().format('YYYY-MM-DD') };
        setRequirements(reqs);
        setBaseline(reqs);
        setSearched(false);
      }
      setFieldErrors({});
      clearResultFilters();
    }
  }, [open, prefilledRoom, prefillDate, suggest, clearResultFilters]);

  const handleSearch = async () => {
    const errors = validateRoomSearchRequirements(requirements);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setFieldErrors({});
    clearResultFilters();
    setSearched(true);
    await suggestions.suggest(requirements);
  };

  const handleBookRoom = async (room: SuggestedRoom) => {
    if (bookingRoomId) return;

    const errors = validateRoomBookingRequirements(requirements);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setBookingRoomId(room.roomId);
    try {
      // Only admins can bypass approval if the room doesn't strictly need it
      const isApprovalRequired =
        !isAdmin || room.conflictStatus === 'warning' || room.needsApproval;
      const statusVal = isApprovalRequired ? 'pendingApproval' : 'active';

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
        approvalStatus: isApprovalRequired ? 'pending' : 'approved',
        status: statusVal,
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
          message: isApprovalRequired
            ? 'Reservation submitted for admin approval.'
            : 'Room reserved successfully!',
        });
        onSuccess?.(result);
        closeAndReset();
      }
    } catch (err: unknown) {
      const errorMsg =
        academicErrorText(err, 'data', 'error', 'message') || 'Failed to create reservation.';
      shikshaMitraToast.error({ message: errorMsg });
    } finally {
      setBookingRoomId(null);
    }
  };

  const closeAndReset = () => {
    setRequirements({ ...defaultRequirements });
    setSearched(false);
    setFieldErrors({});
    setBookingRoomId(null);
    clearResultFilters();
    suggestions.reset();
    onClose();
  };

  const handleClose = () => discardGuard.requestNavigation(closeAndReset);
  return {
    open,
    onClose,
    requirements,
    searched,
    fieldErrors,
    bookingRoomId,
    resultFilters,
    suggestions,
    discardGuard,
    buildingOptions,
    floorOptions,
    filteredSuggestions,
    hasResultFilters,
    patchRequirements,
    patchResultFilters,
    clearResultFilters,
    handleSearch,
    handleBookRoom,
    handleClose,
  };
}
