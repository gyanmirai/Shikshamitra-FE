'use client';

import type { FormikProps } from 'formik';
import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { skipToken } from '@reduxjs/toolkit/query';
import { useGetCommunicationStudentAudienceQuery } from 'src/redux/communication/academic-audience-api';

import type { IAudienceMember, INotificationSendSchema } from '../Components/type';

export const useAudienceStep = (formik: FormikProps<INotificationSendSchema>) => {
  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const { currentData, isFetching, error, refetch } = useGetCommunicationStudentAudienceQuery(
    academicYearId
      ? { academicYearId, search, skipCount: page * pageSize, maxResultCount: pageSize }
      : skipToken
  );
  const selected = new Set(
    formik.values.members.filter((member) => member.isSelect).map((member) => member.id)
  );
  const displayData: IAudienceMember[] = (currentData?.items ?? []).map((student) => ({
    id: student.id,
    name: student.name,
    identifier: student.grNumber ?? undefined,
    rollNumber: student.rollNumber?.toString(),
    division: student.division ?? undefined,
    contactNumber: '',
    type: 'AcademicStudent',
    isSelect: selected.has(student.id),
  }));

  const selectRows = (rows: IAudienceMember[], isSelect: boolean) => {
    const rowIds = new Set(rows.map((row) => row.id));
    const remaining = formik.values.members.filter((member) => !rowIds.has(member.id));
    const added = isSelect ? rows.map((row) => ({ ...row, isSelect: true })) : [];
    void formik.setFieldValue('members', [...remaining, ...added]);
  };

  return {
    displayData,
    page,
    pageSize,
    totalCount: currentData?.totalCount ?? 0,
    isFetching,
    error,
    refetch,
    selectRows,
    changePage: (nextPage: number, nextSize: number) => {
      setPage(nextPage);
      setPageSize(nextSize);
    },
    changeSearch: (value: string) => {
      setSearch(value.trim());
      setPage(0);
    },
  };
};
