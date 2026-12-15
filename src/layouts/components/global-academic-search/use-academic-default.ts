import type { AcademicYear } from 'src/types/school';

import { useRef, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { setDriverNextEnabled } from 'src/utils/driverBtnConfig';
import { findCurrentAcademicYear } from 'src/utils/academic-year';
import { academicYearResolved } from 'src/redux/globalState/globalSlice';

import type { GlobalAcademicSearchOption } from './types';
import type { useAcademicOptions } from './use-academic-options';

type Props = ReturnType<typeof useAcademicOptions> & {
  currentYearId?: string;
  currentRouteSelectionIsScoped: boolean;
  applyAcademicOption: (option: GlobalAcademicSearchOption | null) => void;
};

export function useAcademicDefault({
  accessToken,
  years,
  isLoading,
  isStudentModule,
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

    if (isStudentModule && !currentYearId) dispatch(academicYearResolved());
  }, [
    accessToken,
    applyAcademicOption,
    currentRouteSelectionIsScoped,
    dispatch,
    currentYearId,
    isLoading,
    isStudentModule,
    options,
    yearOptions,
    years?.items,
  ]);
}
