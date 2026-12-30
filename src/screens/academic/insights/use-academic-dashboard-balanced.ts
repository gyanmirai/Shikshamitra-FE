'use client';

import type { AcademicClassOverviewRow } from 'src/redux/academicAPI/academicInsightsTypes';

import { useMemo, useState, useEffect } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useGetAcademicDashboardClassOverviewQuery } from 'src/redux/academicAPI/academicInsightsApi';

import { useAcademicInsightsContext, useAcademicInsightsForContext } from './use-academic-insights';

type ScopeOption = { value: string; label: string };
type AccessReview = {
  contextKey: string;
  after: number;
  insightsFailureId?: string;
  overviewFailureId?: string;
};

const ALL_CLASSES = { value: '', label: 'All Classes' };
const ALL_DIVISIONS = { value: '', label: 'All Divisions' };
const EMPTY_ROWS: AcademicClassOverviewRow[] = [];

const isStaffRole = (role?: string) => Boolean(role && role !== 'student' && role !== 'parent');

function classOptionsFor(rows: AcademicClassOverviewRow[]): ScopeOption[] {
  const names = new Map<string, string>();
  rows.forEach(({ standardId, standardName }) => names.set(standardId, standardName));
  return [ALL_CLASSES, ...Array.from(names, ([value, label]) => ({ value, label }))];
}

function scopeHref(pathname: string, search: string, standardId: string, divisionId: string) {
  const next = new URLSearchParams(search);
  if (standardId) next.set('standardId', standardId);
  else next.delete('standardId');
  if (standardId && divisionId) next.set('divisionId', divisionId);
  else next.delete('divisionId');
  const query = next.toString();
  return query ? `${pathname}?${query}` : pathname;
}

function isAccessFailure(error: unknown) {
  return Boolean(error && typeof error === 'object' && 'status' in error &&
    (error.status === 401 || error.status === 403 ||
      (error.status === 'PARSING_ERROR' && 'originalStatus' in error &&
        (error.originalStatus === 401 || error.originalStatus === 403)) ||
      (error.status === 'CUSTOM_ERROR' && 'error' in error &&
        typeof error.error === 'string' && error.error.includes('authentication session changed'))));
}

export function useAcademicDashboardBalanced() {
  const context = useAcademicInsightsContext();
  const { contextKey, hasContext, authorized } = context;
  const enabled = hasContext && authorized;
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const search = params.toString();
  const requestedClass = params.get('standardId') ?? '';
  const requestedDivision = params.get('divisionId') ?? '';
  const [urlOwner, setUrlOwner] = useState<string | null>(enabled ? contextKey : null);
  const [confirmedRole, setConfirmedRole] = useState<{ contextKey: string; role: string }>();
  const [accessReview, setAccessReview] = useState<AccessReview>();
  const ownsUrl = enabled && (urlOwner === null || urlOwner === contextKey);
  const knownRole = enabled && confirmedRole?.contextKey === contextKey ? confirmedRole.role : undefined;

  // A scope URL from a previous account or academic context must never be
  // replayed while the new context's options are still being verified.
  useEffect(() => {
    if (urlOwner === null) {
      if (enabled) setUrlOwner(contextKey);
      return;
    }
    if (!ownsUrl) {
      if (requestedClass || requestedDivision) {
        setUrlOwner('');
        router.replace(scopeHref(pathname, search, '', ''), { scroll: false });
      } else if (enabled) setUrlOwner(contextKey);
      else setUrlOwner('');
    }
  }, [urlOwner, contextKey, enabled, ownsUrl, requestedClass, requestedDivision, search, pathname, router]);

  const classOverviewQuery = useGetAcademicDashboardClassOverviewQuery({
    academicYearId: context.academicYearId,
    boardId: context.boardId,
    educationMediumId: context.educationMediumId,
    accessKey: context.accessKey,
    sessionOwner: context.sessionOwner,
  }, {
    skip: !enabled || !isStaffRole(knownRole),
    refetchOnMountOrArgChange: 60,
  });
  const overviewDenied = enabled && isStaffRole(knownRole) && isAccessFailure(classOverviewQuery.error);
  const overviewData = enabled && isStaffRole(knownRole) && !overviewDenied
    ? classOverviewQuery.currentData : undefined;
  const rows = overviewData?.rows ?? EMPTY_ROWS;
  const classOptions = useMemo(() => classOptionsFor(rows), [rows]);
  const standardId = ownsUrl && rows.some((row) => row.standardId === requestedClass) ? requestedClass : '';
  const divisionOptions = useMemo(() => [ALL_DIVISIONS, ...rows
    .filter((row) => row.standardId === standardId)
    .map(({ divisionId: value, divisionName: label }) => ({ value, label }))], [rows, standardId]);
  const divisionId = standardId && divisionOptions.some(({ value }) => value === requestedDivision)
    ? requestedDivision : '';
  const query = useAcademicInsightsForContext(context, { standardId, divisionId });
  const { refetch: refetchInsights } = query;
  const { refetch: refetchOverview } = classOverviewQuery;
  const responseRole = query.data?.role;
  const role = responseRole ?? knownRole;
  const isStaff = enabled && isStaffRole(role);
  const insightsDenied = isAccessFailure(query.error);
  const review = accessReview?.contextKey === contextKey ? accessReview : undefined;
  const reviewPending = Boolean(review && (
    !query.data || query.isFetching || (query.fulfilledTimeStamp ?? 0) < review.after ||
    (isStaffRole(responseRole) && (
      !overviewData || classOverviewQuery.isFetching || (classOverviewQuery.fulfilledTimeStamp ?? 0) < review.after
    ))
  ));
  const scopeAccessBlocked = enabled && (insightsDenied || (overviewDenied && isStaff) || reviewPending);
  const visibleOverview = isStaff && !scopeAccessBlocked ? overviewData : undefined;

  // A denied response can race with a still-cached success for the other
  // endpoint. Keep both snapshots hidden until they are re-authorized after
  // that rejection. A newly verified student/parent needs only their own
  // insight read, never a second staff overview read.
  const insightsFailureId = insightsDenied ? query.requestId ?? 'insights' : undefined;
  const overviewFailureId = overviewDenied ? classOverviewQuery.requestId ?? 'overview' : undefined;
  useEffect(() => {
    const after = Date.now() + 1;
    setAccessReview((previous) => {
      if (!enabled) return undefined;
      const current = previous?.contextKey === contextKey ? previous : undefined;
      if (insightsFailureId || overviewFailureId) {
        if (!current ||
            (insightsFailureId && insightsFailureId !== current.insightsFailureId) ||
            (overviewFailureId && overviewFailureId !== current.overviewFailureId)) {
          return {
            contextKey, after,
            insightsFailureId: insightsFailureId ?? current?.insightsFailureId,
            overviewFailureId: overviewFailureId ?? current?.overviewFailureId,
          };
        }
        return current;
      }
      return reviewPending ? current : undefined;
    });
  }, [contextKey, enabled, insightsFailureId, overviewFailureId, reviewPending]);

  // Revalidate an older cached result once its counterpart reports a denial.
  // In particular, a fresh global insight may resolve to a verified personal
  // role when the previously available staff scope is no longer permitted.
  useEffect(() => {
    if (!review || !enabled || !query.data || query.isFetching || query.isError ||
        (query.fulfilledTimeStamp ?? 0) >= review.after) return;
    refetchInsights();
  }, [review, enabled, query.data, query.isFetching, query.isError, query.fulfilledTimeStamp, refetchInsights]);

  useEffect(() => {
    if (!review || !enabled || !overviewData || classOverviewQuery.isFetching ||
        classOverviewQuery.isError || (classOverviewQuery.fulfilledTimeStamp ?? 0) >= review.after) return;
    refetchOverview();
  }, [review, enabled, overviewData, classOverviewQuery.isFetching, classOverviewQuery.isError,
      classOverviewQuery.fulfilledTimeStamp, refetchOverview]);

  useEffect(() => {
    if (!enabled) {
      setConfirmedRole(undefined);
    } else if (responseRole) {
      setConfirmedRole((previous) =>
        previous?.contextKey === contextKey && previous.role === responseRole
          ? previous
          : { contextKey, role: responseRole });
    }
  }, [contextKey, enabled, responseRole]);

  // Normalize an invalid or incompatible filter only after obtaining the
  // authorized options. An unavailable response never validates an ID.
  useEffect(() => {
    if (!ownsUrl || !visibleOverview ||
        (standardId === requestedClass && divisionId === requestedDivision)) return;
    router.replace(scopeHref(pathname, search, standardId, divisionId), { scroll: false });
  }, [ownsUrl, visibleOverview, standardId, divisionId, requestedClass, requestedDivision, search, pathname, router]);

  // A verified personal dashboard never exposes class or division choices.
  useEffect(() => {
    if (!ownsUrl || !role || isStaff || (!requestedClass && !requestedDivision)) return;
    router.replace(scopeHref(pathname, search, '', ''), { scroll: false });
  }, [ownsUrl, role, isStaff, requestedClass, requestedDivision, search, pathname, router]);

  function selectClass(value: string) {
    if (!ownsUrl || !visibleOverview || !classOptions.some((option) => option.value === value)) return;
    if (value !== standardId) router.push(scopeHref(pathname, search, value, ''), { scroll: false });
  }

  function selectDivision(value: string) {
    if (!ownsUrl || !standardId || !visibleOverview ||
        !divisionOptions.some((option) => option.value === value)) return;
    if (value !== divisionId) router.push(scopeHref(pathname, search, standardId, value), { scroll: false });
  }

  const scopedRows = useMemo(() => rows.filter((row) =>
    (!standardId || row.standardId === standardId) && (!divisionId || row.divisionId === divisionId)
  ), [rows, standardId, divisionId]);

  return {
    query: scopeAccessBlocked ? { ...query, data: undefined, currentData: undefined } : query,
    role, isStaff, scopeAccessBlocked,
    classOptions: visibleOverview ? classOptions : [ALL_CLASSES],
    divisionOptions: visibleOverview ? divisionOptions : [ALL_DIVISIONS],
    standardId: visibleOverview ? standardId : '',
    divisionId: visibleOverview ? divisionId : '',
    selectClass, selectDivision,
    scopedRows: visibleOverview ? scopedRows : EMPTY_ROWS,
    classOverview: {
      ...classOverviewQuery,
      data: visibleOverview,
      currentData: visibleOverview,
      isLoading: isStaff && !visibleOverview && !classOverviewQuery.isError && !scopeAccessBlocked,
    },
  };
}
