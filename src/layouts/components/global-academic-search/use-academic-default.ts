import type { AcademicYear } from 'src/types/school';

import { useRef, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { setDriverNextEnabled } from 'src/utils/driverBtnConfig';
import { findCurrentAcademicYear } from 'src/utils/academic-year';
import { academicYearResolved } from 'src/redux/globalState/globalSlice';
import { isSessionRecoveryInProgress, takeAcademicRecoveryContext } from 'src/redux/auth/session-recovery';

import type { GlobalAcademicSearchOption } from './types';
import type { useAcademicOptions } from './use-academic-options';

type Props = ReturnType<typeof useAcademicOptions> & {
  currentYearId?: string;
  currentRouteSelectionIsScoped: boolean;
  applyAcademicOption: (option: GlobalAcademicSearchOption | null) => void;
};

export function useAcademicDefault({
  accessToken,
  recoveryOwner,
  scopeResolved,
  years,
  isLoading,
  isStudentModule,
  isYearOnly,
  isAttendance,
  options,
  yearOptions,
  currentYearId,
  currentRouteSelectionIsScoped,
  applyAcademicOption,
}: Props) {
  const dispatch = useDispatch();
  const autoSelectedAccessTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!accessToken || isLoading) return;

    if (
      !isSessionRecoveryInProgress() && scopeResolved && recoveryOwner?.sub && window.location.pathname === '/academic/courseSubjects' &&
      years?.items && options.length
    ) {
      const recovery = takeAcademicRecoveryContext(recoveryOwner);
      const matchingOption = recovery && options.find((option) =>
        option.academicYear.id === recovery.yearId &&
        option.board?.id === recovery.boardId && option.medium?.id === recovery.mediumId
      );
      if (matchingOption) {
        applyAcademicOption(matchingOption);
        setDriverNextEnabled(true);
        autoSelectedAccessTokenRef.current = accessToken;
        return;
      }
    }

    if (isAttendance && !currentYearId && yearOptions.length) {
      const current = findCurrentAcademicYear(yearOptions.map((item) => item.academicYear));
      const preferred =
        yearOptions.find((item) => item.academicYear.id === current?.id) ??
        (yearOptions.length === 1 ? yearOptions[0] : undefined);
      if (preferred) {
        applyAcademicOption(preferred);
        autoSelectedAccessTokenRef.current = accessToken;
        return;
      }
    }

    if (autoSelectedAccessTokenRef.current !== accessToken && years?.items.length) {
      if (currentYearId && currentRouteSelectionIsScoped) {
        autoSelectedAccessTokenRef.current = accessToken;
      } else {
        const academicYear = findCurrentAcademicYear<AcademicYear>(years.items);
        const defaultOption =
          options.find((option) => option.academicYear.id === academicYear?.id) ??
          yearOptions.find((option) => option.academicYear.id === academicYear?.id) ??
          (isStudentModule ? (options[0] ?? yearOptions[0]) : null);
        if (defaultOption) {
          applyAcademicOption(defaultOption);
          setDriverNextEnabled(true);
          autoSelectedAccessTokenRef.current = accessToken;
          return;
        }
      }
    }

    if ((isStudentModule || isYearOnly) && !currentYearId) dispatch(academicYearResolved());
  }, [
    accessToken,
    recoveryOwner,
    scopeResolved,
    applyAcademicOption,
    currentRouteSelectionIsScoped,
    dispatch,
    currentYearId,
    isLoading,
    isStudentModule,
    isYearOnly,
    isAttendance,
    options,
    yearOptions,
    years?.items,
  ]);
}
