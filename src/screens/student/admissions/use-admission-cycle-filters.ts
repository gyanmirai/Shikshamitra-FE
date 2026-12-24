'use client';

import type { AdmissionCycleStatus } from 'src/redux/student/admissions/admission-cycles-api';

import { useState } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useStudentSetupEmbedding } from 'src/screens/student/setup/embedding';

import { ADMISSION_PAGE_SIZES } from './admission-page-sizes';

export type AdmissionCycleFilters = {
  status: AdmissionCycleStatus | '';
  search: string;
  columnFilters: string;
  page: number;
  rowsPerPage: number;
};

const readNumberFilter = <T extends number>(
  value: string | null,
  minimum: number,
  maximum: number
): T | '' => {
  const parsed = Number(value);
  return value !== null &&
    value !== '' &&
    Number.isInteger(parsed) &&
    parsed >= minimum &&
    parsed <= maximum
    ? (parsed as T)
    : '';
};

const readPage = (value: string | null) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed - 1 : 0;
};

const readRowsPerPage = (value: string | null) => {
  const parsed = Number(value);
  return ADMISSION_PAGE_SIZES.includes(parsed) ? parsed : 10;
};

const areFiltersEqual = (current: AdmissionCycleFilters, next: AdmissionCycleFilters) =>
  (Object.keys(next) as (keyof AdmissionCycleFilters)[]).every((key) => current[key] === next[key]);

export function useAdmissionCycleFilters() {
  const { embedded } = useStudentSetupEmbedding();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [filters, setFilters] = useState<AdmissionCycleFilters>(() => ({
    status: readNumberFilter<AdmissionCycleStatus>(searchParams.get('status'), 0, 3),
    search: searchParams.get('search') ?? '',
    columnFilters: searchParams.get('filters') ?? '',
    page: readPage(searchParams.get('page')),
    rowsPerPage: readRowsPerPage(searchParams.get('size')),
  }));

  const commit = (next: AdmissionCycleFilters) => {
    if (areFiltersEqual(filters, next)) return;

    setFilters(next);
    if (embedded) return;
    const params = new URLSearchParams();
    const values: Record<string, string> = {
      status: next.status === '' ? '' : String(next.status),
      search: next.search,
      filters: next.columnFilters,
      page: next.page > 0 ? String(next.page + 1) : '',
      size: next.rowsPerPage !== 10 ? String(next.rowsPerPage) : '',
    };
    Object.entries(values).forEach(([key, value]) => value && params.set(key, value));
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const update = (changes: Partial<AdmissionCycleFilters>) =>
    commit({ ...filters, ...changes, page: changes.page ?? 0 });

  const clear = () =>
    commit({
      status: '',
      search: '',
      columnFilters: '',
      page: 0,
      rowsPerPage: filters.rowsPerPage,
    });

  return { filters, update, clear };
}
