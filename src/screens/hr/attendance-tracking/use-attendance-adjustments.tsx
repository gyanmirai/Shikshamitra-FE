import React, { useState } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import {
  useAdjustAttendanceRegisterMutation,
  useBulkAdjustAttendanceRegisterMutation,
} from 'src/redux/hr/attendanceApi';

import { registerColumns } from './register-columns';
import { isRegisterQueryLocked } from './table-query-guard';
import { useAttendanceRegister } from './use-attendance-register';
import { AttendanceAdjustmentDialog } from './AttendanceAdjustmentDialog';
import { AttendanceRegisterExpandedDays } from './AttendanceRegisterExpandedDays';
import {
  toWireTime,
  getDayIdentifier,
  toEditableStatus,
  editableStatusMeta,
  type RegisterStatus,
  type AttendanceDraft,
  type AttendanceRegisterRow,
  type GroupedAttendanceRegisterRow,
} from './attendance-register-model';
import {
  adjustmentInTime,
  adjustmentOutTime,
  validateAttendanceDraft,
  getAttendanceAdjustmentTimes,
  needsAttendanceAdjustmentRefresh,
  reconcileBulkAttendanceAdjustment,
  isUnresolvedLegacyHalfDayAdjustment,
  getSingleAttendanceAdjustmentFailure,
  buildBulkAttendanceAdjustmentBatches,
  preservesAttendanceAdjustmentPunches,
} from './adjustment-state';

import type { AttendanceDraftErrors, AttendanceAdjustmentResult } from './adjustment-state';

const attendanceTargetKey = (row: AttendanceRegisterRow) =>
  `${row.employeeId}_${row.attendanceDate}`;
const refreshedAdjustmentMessage =
  'Attendance refreshed. Review the retained draft before saving again.';
const unavailableAdjustmentMessage =
  'The affected attendance could not be refreshed in the current view. Your draft is retained. Check the register filters and current access before trying again.';

export function useAttendanceAdjustments() {
  const [editRow, setEditRow] = useState<AttendanceRegisterRow | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkRows, setBulkRows] = useState<AttendanceRegisterRow[] | null>(null);
  const [adjustmentRetryBlocked, setAdjustmentRetryBlocked] = useState(false);
  const [isSavingAdjustment, setIsSavingAdjustment] = useState(false);
  const adjustmentInFlight = React.useRef(false);
  const [draft, setDraft] = useState<AttendanceDraft>({
    status: 'Present' as RegisterStatus,
    inTime: '',
    outTime: '',
    remarks: '',
    reason: '',
  });
  const [draftErrors, setDraftErrors] = useState<AttendanceDraftErrors>({});
  const [adjustmentError, setAdjustmentError] = useState<string | null>(null);
  const [adjustAttendance, { isLoading: isAdjusting }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAdjustAttendanceRegisterMutation,
  });

  const [bulkAdjustAttendance, { isLoading: isBulkAdjusting }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useBulkAdjustAttendanceRegisterMutation,
  });

  const queryLocked = isRegisterQueryLocked({
    editRow,
    bulkOpen,
    isAdjusting,
    isBulkAdjusting,
  });
  const register = useAttendanceRegister(queryLocked);
  const {
    selectedRows,
    rows,
    retryTable,
    fetchEmployeeDays,
    getEmployeeDayParams,
    rememberDays,
    setSelectedIds,
    selectableDayRows,
    selectedIdSet,
    getLoadedDays,
    canEditRows,
  } = register;
  const bulkTargetRows = bulkRows ?? selectedRows;
  const editableBulkRows = bulkTargetRows.filter((row) => row.canEdit);
  const blockedSelectedCount = bulkTargetRows.length - editableBulkRows.length;

  const openEdit = (row: AttendanceRegisterRow) => {
    if (!canEditRows || !row.canEdit) return;
    setEditRow(row);
    setDraftErrors({});
    setAdjustmentError(null);
    setDraft({
      status: toEditableStatus(row.status),
      inTime: adjustmentInTime(row),
      outTime: adjustmentOutTime(row),
      remarks: row.remarks || '',
      reason: '',
    });
  };

  const closeDialogs = () => {
    setEditRow(null);
    setBulkOpen(false);
    setBulkRows(null);
    setAdjustmentRetryBlocked(false);
    setDraftErrors({});
    setAdjustmentError(null);
  };

  const adjustmentRows = editRow ? [editRow] : bulkTargetRows;
  const savingAdjustment = isSavingAdjustment || isAdjusting || isBulkAdjusting;
  const remarksOnlyAdjustment = isUnresolvedLegacyHalfDayAdjustment(editRow);
  const singleMetadataOnly =
    remarksOnlyAdjustment ||
    Boolean(
      editRow?.isMarked &&
      draft.status === toEditableStatus(editRow.status) &&
      preservesAttendanceAdjustmentPunches(draft, editRow)
    );

  const adjustmentTimes = getAttendanceAdjustmentTimes(draft, adjustmentRows);
  const explicitEdits =
    singleMetadataOnly || adjustmentRows.some((row) => row.requiresExplicitPunchEdit);

  const refreshAdjustmentTargets = async () => {
    try {
      if (rows.some((group) => group.days?.length)) {
        const refreshed = (await retryTable().unwrap()) as {
          items: GroupedAttendanceRegisterRow[];
        };
        return new Map(
          refreshed.items
            .flatMap((group) => group.days)
            .map((row) => [attendanceTargetKey(row), row])
        );
      }

      const refreshed = new Map<string, AttendanceRegisterRow>();
      const refreshedPage = (await retryTable().unwrap()) as {
        items: GroupedAttendanceRegisterRow[];
      };
      const visibleEmployees = new Set(refreshedPage.items.map((group) => group.employeeId));
      const employees = [...new Set(adjustmentRows.map((row) => row.employeeId))].filter(
        (employeeId) => visibleEmployees.has(employeeId)
      );
      await employees.reduce(async (previous, employeeId) => {
        await previous;
        const result = (await fetchEmployeeDays(getEmployeeDayParams(employeeId)).unwrap()) as {
          items: GroupedAttendanceRegisterRow[];
        };
        const days = result.items.find((group) => group.employeeId === employeeId)?.days ?? [];
        rememberDays(employeeId, days);
        days.forEach((day) => refreshed.set(attendanceTargetKey(day), day));
      }, Promise.resolve());
      return refreshed;
    } catch {
      return null;
    }
  };

  const buildAdjustmentPayload = (row: AttendanceRegisterRow) => {
    const keepStatus = row.isMarked && draft.status === toEditableStatus(row.status);
    const statusOnly = row.captureMode === 'manual_status';
    const clearStatusOnlyPunches = statusOnly && !keepStatus;
    const inOperation = singleMetadataOnly
      ? 'keep'
      : clearStatusOnlyPunches
        ? 'clear'
        : (draft.inPunchOperation ?? 'keep');
    const outOperation = singleMetadataOnly
      ? 'keep'
      : clearStatusOnlyPunches
        ? 'clear'
        : (draft.outPunchOperation ?? 'keep');
    const keepOnly = inOperation === 'keep' && outOperation === 'keep';
    return {
      ...(row.attendanceId
        ? { attendanceId: row.attendanceId }
        : { employeeId: row.employeeId, attendanceDate: row.attendanceDate }),
      ...(!singleMetadataOnly && (!explicitEdits || !keepStatus || !keepOnly)
        ? { statusWire: editableStatusMeta(draft.status).wire }
        : {}),
      ...(explicitEdits
        ? {
            inPunchEdit: {
              operation: inOperation,
              ...(inOperation === 'replace' && { value: draft.inTime.trim() }),
            },
            outPunchEdit: {
              operation: outOperation,
              ...(outOperation === 'replace' && { value: draft.outTime.trim() }),
            },
          }
        : {
            inTime: toWireTime(adjustmentTimes.inTime),
            outTime: toWireTime(adjustmentTimes.outTime),
          }),
      remarks: draft.remarks,
      reason: draft.reason,
    };
  };

  const saveInline = async () => {
    if (!editRow || adjustmentInFlight.current || adjustmentRetryBlocked) return;

    const errors = validateAttendanceDraft(draft, singleMetadataOnly ? [] : adjustmentRows);
    if (Object.keys(errors).length) {
      setDraftErrors(errors);
      return;
    }

    adjustmentInFlight.current = true;
    setIsSavingAdjustment(true);
    try {
      const result = await adjustAttendance(buildAdjustmentPayload(editRow)).unwrap();
      const failure = getSingleAttendanceAdjustmentFailure(result);
      if (failure) {
        if (needsAttendanceAdjustmentRefresh(result)) {
          const refreshed = await refreshAdjustmentTargets();
          const latest = refreshed?.get(attendanceTargetKey(editRow));
          if (latest?.canEdit && latest.requiresExplicitPunchEdit) {
            setEditRow(latest);
            setDraft((previous) => {
              const inChanged = previous.inTime !== adjustmentInTime(editRow);
              const outChanged = previous.outTime !== adjustmentOutTime(editRow);
              return {
                ...previous,
                status:
                  previous.status === toEditableStatus(editRow.status)
                    ? toEditableStatus(latest.status)
                    : previous.status,
                remarks:
                  previous.remarks === (editRow.remarks || '')
                    ? latest.remarks || ''
                    : previous.remarks,
                inTime: inChanged ? previous.inTime : adjustmentInTime(latest),
                outTime: outChanged ? previous.outTime : adjustmentOutTime(latest),
                inPunchOperation: inChanged ? (previous.inTime ? 'replace' : 'clear') : 'keep',
                outPunchOperation: outChanged ? (previous.outTime ? 'replace' : 'clear') : 'keep',
              };
            });
            setAdjustmentError(refreshedAdjustmentMessage);
          } else {
            setAdjustmentRetryBlocked(true);
            setAdjustmentError(unavailableAdjustmentMessage);
          }
          return;
        }
        setAdjustmentError(failure);
        return;
      }
      setAdjustmentError(null);
      shikshaMitraToast.success({ message: 'Attendance adjusted.' });
      closeDialogs();
    } catch {
      shikshaMitraToast.error({ message: 'Failed to adjust attendance.' });
    } finally {
      adjustmentInFlight.current = false;
      setIsSavingAdjustment(false);
    }
  };

  const saveBulk = async () => {
    if (adjustmentInFlight.current || adjustmentRetryBlocked) return;
    if (!editableBulkRows.length) {
      shikshaMitraToast.error({ message: 'No editable rows selected.' });
      return;
    }

    const batches = buildBulkAttendanceAdjustmentBatches(draft, editableBulkRows);
    const classificationRows = batches.flatMap(({ targets, payload }) =>
      payload.statusWire ? targets : []
    );
    const errors = validateAttendanceDraft(draft, classificationRows);
    if (Object.keys(errors).length) {
      setDraftErrors(errors);
      return;
    }

    adjustmentInFlight.current = true;
    setIsSavingAdjustment(true);
    try {
      const empty = Promise.resolve<
        { targets: AttendanceRegisterRow[]; result?: AttendanceAdjustmentResult }[]
      >([]);
      const acknowledgements = await batches.reduce(async (previous, { targets, payload }) => {
        const completedRequests = await previous;
        const result = await bulkAdjustAttendance(payload)
          .unwrap()
          .catch(() => undefined);
        return [...completedRequests, { targets, result }];
      }, empty);
      const outcome = reconcileBulkAttendanceAdjustment(acknowledgements);
      if (!outcome.complete) {
        let { pendingRows, retryBlocked, message } = outcome;
        if (!retryBlocked && outcome.refreshRows.length) {
          const refreshed = await refreshAdjustmentTargets();
          if (
            !refreshed ||
            outcome.refreshRows.some(
              (row) => !refreshed.get(attendanceTargetKey(row))?.requiresExplicitPunchEdit
            )
          ) {
            retryBlocked = true;
            message = `${message}\n${unavailableAdjustmentMessage}`;
          } else {
            pendingRows = pendingRows.map((row) => refreshed.get(attendanceTargetKey(row)) ?? row);
            setDraft((previous) => ({
              ...previous,
              inPunchOperation: previous.inPunchOperation ?? (previous.inTime ? 'replace' : 'keep'),
              outPunchOperation:
                previous.outPunchOperation ?? (previous.outTime ? 'replace' : 'keep'),
            }));
            retryBlocked = !pendingRows.some((row) => row.canEdit);
            message = `${message}\n${retryBlocked ? unavailableAdjustmentMessage : refreshedAdjustmentMessage}`;
          }
        }
        setBulkRows(pendingRows);
        setSelectedIds(pendingRows.map(getDayIdentifier));
        setAdjustmentRetryBlocked(retryBlocked);
        setAdjustmentError(message);
        return;
      }
      shikshaMitraToast.success({ message: `Updated ${outcome.updatedCount} row(s).` });
      setSelectedIds([]);
      closeDialogs();
    } catch {
      setAdjustmentRetryBlocked(true);
      setAdjustmentError(
        'The bulk adjustment outcome could not be confirmed. Your draft is retained. Close and refresh the register before submitting again to avoid repeating successful updates.'
      );
    } finally {
      adjustmentInFlight.current = false;
      setIsSavingAdjustment(false);
    }
  };

  const openBulk = (targets: AttendanceRegisterRow[]) => {
    if (!canEditRows || !targets.some((row) => row.canEdit)) return;
    setBulkRows(targets);
    setAdjustmentRetryBlocked(false);
    setAdjustmentError(null);
    setDraft({
      status: 'Present',
      inTime: '',
      outTime: '',
      remarks: '',
      reason: '',
      ...(targets.some((row) => row.canEdit && row.requiresExplicitPunchEdit) && {
        inPunchOperation: 'keep',
        outPunchOperation: 'keep',
      }),
    });
    setDraftErrors({});
    setBulkOpen(true);
  };

  const columns = registerColumns({
    canEditRows,
    selectableDayRows,
    selectedIdSet,
    setSelectedIds,
    getLoadedDays,
    renderExpandedDays: (row, toggleDaySelection) => (
      <AttendanceRegisterExpandedDays
        group={row}
        params={getEmployeeDayParams(row.employeeId)}
        onLoaded={rememberDays}
        canEditRows={canEditRows}
        selectedIdSet={selectedIdSet}
        toggleDaySelection={toggleDaySelection}
        openEdit={openEdit}
      />
    ),
    openBulk,
  });

  const renderAdjustmentDialog = (isBulk: boolean) => (
    <AttendanceAdjustmentDialog
      open={isBulk ? bulkOpen : Boolean(editRow)}
      isBulk={isBulk}
      editableCount={editableBulkRows.length}
      blockedSelectedCount={blockedSelectedCount}
      savingAdjustment={savingAdjustment}
      adjustmentRetryBlocked={adjustmentRetryBlocked}
      remarksOnly={remarksOnlyAdjustment}
      adjustmentRows={adjustmentRows}
      adjustmentError={adjustmentError}
      draft={draft}
      draftErrors={draftErrors}
      setDraft={setDraft}
      setDraftErrors={setDraftErrors}
      onClose={() => {
        if (!adjustmentInFlight.current) closeDialogs();
      }}
      onSave={isBulk ? saveBulk : saveInline}
    />
  );

  return { register, queryLocked, openBulk, columns, renderAdjustmentDialog };
}
