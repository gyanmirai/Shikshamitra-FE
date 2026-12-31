import type {
  AdmissionReportType,
  AdmissionReportOptions,
  AdmissionReportRequest,
  AdmissionReportPreview,
  AdmissionDecisionQueue,
} from 'src/redux/student/admissions/admission-reports-api';

import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

import { admissionTrackLabels } from '../admission-offering-model';
import { recordsQueryUrl, positivePageValue } from '../../records/records-url-state';
import {
  reportFilterValues,
  reportScopeOfferings,
  usesReportCheckboxes,
} from './admission-report-multi-filters';

import type { AdmissionMultiFilter } from './admission-report-multi-filters';

dayjs.extend(customParseFormat);

export const reportDefinitions = {
  Inquiry: {
    name: 'Inquiries & Follow-ups',
    description:
      'Review inquiries, staff who handled them, follow-up status, and applications started.',
    icon: 'mdi:account-question-outline',
  },
  Applications: {
    name: 'Applications & Pending Actions',
    description: 'Review application stages, status, and pending work with parents or staff.',
    icon: 'mdi:chart-timeline-variant',
  },
  Decisions: {
    name: 'Decisions & Finalization',
    description: 'Review admission decisions, finalization, and student activation.',
    icon: 'mdi:account-check-outline',
  },
  Documents: {
    name: 'Documents & Verification',
    description: 'Find missing documents and track verification and replacement requests.',
    icon: 'mdi:file-document-check-outline',
  },
  Overview: {
    name: 'Admissions Overview',
    description: 'Compare admissions activity by class, offering, and date.',
    icon: 'mdi:chart-box-outline',
  },
} satisfies Record<AdmissionReportType, { name: string; description: string; icon: string }>;

export const reportTypes = Object.keys(reportDefinitions) as AdmissionReportType[];

export const reportPageSizes = [10, 25, 50, 100];
export const reportPageSize = 25;
export const allReportFilterValues = '__all__';

const historySortColumns = ['reportType', 'fileName', 'creationTime', 'rowCount'];

export function readReportHistoryState(params: Pick<URLSearchParams, 'get'>) {
  const size = Number(params.get('size'));
  const sort = params.get('sort');
  const direction = params.get('direction') === 'desc' ? ('desc' as const) : ('asc' as const);
  return {
    reportType: reportTypes.find((type) => type === params.get('type')),
    search: params.get('search')?.slice(0, 128) ?? '',
    page: positivePageValue(params.get('page'), 0, 100000),
    pageSize: reportPageSizes.includes(size) ? size : reportPageSize,
    sorts: sort && historySortColumns.includes(sort) ? [{ column: sort, direction }] : [],
  };
}

export function latestReportHistoryUrl(pathname: string, query: string) {
  return recordsQueryUrl(pathname, query, {
    view: undefined,
    type: undefined,
    search: undefined,
    page: undefined,
    sort: undefined,
    direction: undefined,
  });
}

export const isCurrentQueueTotal = (label: string) => label.startsWith('Currently ');

export const decisionQueueLabels: Record<AdmissionDecisionQueue, string> = {
  decision: 'Awaiting Decision',
  finalization: 'Awaiting Finalization',
  activation: 'Awaiting Activation',
};

export function admissionReportScope(
  request: AdmissionReportRequest,
  options: AdmissionReportOptions,
  year: string
) {
  const selectedNames = (
    field: AdmissionMultiFilter,
    entries: [string | number, string | null | undefined][]
  ) => {
    const names = new Map(entries);
    return reportFilterValues(request, field).map((id) => names.get(id) ?? 'Saved Selection');
  };
  const groups = [
    [
      'Admission Period',
      selectedNames(
        'cycleIds',
        options.cycles.map(({ id, name }) => [id, name])
      ),
    ],
    [
      'Board',
      selectedNames(
        'boardIds',
        options.offerings.map(({ boardId, boardName }) => [boardId, boardName])
      ),
    ],
    [
      'Medium',
      selectedNames(
        'mediumIds',
        options.offerings.map(({ mediumId, mediumName }) => [mediumId, mediumName])
      ),
    ],
    [
      'Class',
      selectedNames(
        'standardIds',
        options.offerings.map(({ standardId, standardName, name }) => [
          standardId,
          standardName ?? name,
        ])
      ),
    ],
    [
      'Admission Type',
      selectedNames(
        'tracks',
        options.offerings.map(({ track }) => [track, admissionTrackLabels[track]])
      ),
    ],
    [
      'Offering',
      selectedNames(
        'offeringIds',
        options.offerings.map(({ id, name }) => [id, name])
      ),
    ],
  ] as const;
  const dates = [
    request.from && `From ${dayjs(request.from).format('DD-MM-YYYY')}`,
    request.to && `To ${dayjs(request.to).format('DD-MM-YYYY')}`,
  ].filter(Boolean);
  return [
    year,
    ...(request.reportType === 'Documents' && request.documentSection
      ? [request.documentSection === 'setup' ? 'Student Enrollment' : 'Admissions']
      : []),
    ...groups.flatMap(([label, names]) => (names.length ? [`${label}: ${names.join(', ')}`] : [])),
    ...dates,
  ].join(' · ');
}

export function canQueueReport(type: AdmissionReportType, data?: AdmissionReportPreview) {
  return Boolean(
    data?.totalCount ||
    (type === 'Overview' &&
      Object.entries(data?.summary ?? {}).some(
        ([label, count]) => isCurrentQueueTotal(label) && count > 0
      ))
  );
}

export type ReportErrors = Partial<Record<keyof AdmissionReportRequest, string>>;

export function validateReportRequest(
  request: AdmissionReportRequest,
  options: AdmissionReportOptions
) {
  const errors: ReportErrors = {};
  const {
    academicYearId,
    reportType,
    cycleId,
    boardId,
    mediumId,
    standardId,
    offeringId,
    track,
    from,
    to,
    documentSection,
  } = request;
  if (!academicYearId) errors.academicYearId = 'Select an academic year.';
  if (!options.reportTypes.includes(reportType))
    errors.reportType = 'This report is unavailable with your current access.';
  if (from && !dayjs(from, 'YYYY-MM-DD', true).isValid()) errors.from = 'Enter a valid start date.';
  if (to && !dayjs(to, 'YYYY-MM-DD', true).isValid()) errors.to = 'Enter a valid end date.';
  if (!errors.from && !errors.to && from && to && from > to)
    errors.from = 'Start date must be on or before end date.';
  if (cycleId && !options.cycles.some((cycle) => cycle.id === cycleId)) {
    errors.cycleId = 'Select an available admission period.';
  }
  const byCycle = options.offerings.filter((offering) => !cycleId || offering.cycleId === cycleId);
  const byBoard = byCycle.filter((offering) => !boardId || offering.boardId === boardId);
  const byMedium = byBoard.filter((offering) => !mediumId || offering.mediumId === mediumId);
  const byClass = byMedium.filter((offering) => !standardId || offering.standardId === standardId);
  const byTrack = byClass.filter((offering) => track == null || offering.track === track);
  if (boardId && !byBoard.length) errors.boardId = 'Select an available board.';
  if (mediumId && !byMedium.length) errors.mediumId = 'Select an available medium.';
  if (standardId && !byClass.length) errors.standardId = 'Select an available class.';
  if (track != null && !byTrack.length) errors.track = 'Select an available admission type.';
  if (offeringId && !byTrack.some((offering) => offering.id === offeringId)) {
    errors.offeringId = 'Select an offering in the current scope.';
  }
  if (
    reportType === 'Documents' &&
    (!documentSection || !options.documentSections?.includes(documentSection))
  ) {
    errors.documentSection = 'Select an available document section.';
  }
  if (
    request.counsellorId &&
    !options.counsellors.some((person) => person.id === request.counsellorId)
  ) {
    errors.counsellorId = 'Select an available counsellor.';
  }
  if (usesReportCheckboxes(reportType)) {
    const available = reportScopeOfferings(request, options.offerings);
    const has = (values: (string | number)[], choices: (string | number)[]) =>
      values.every((value) => choices.includes(value));
    if (
      !has(
        reportFilterValues(request, 'cycleIds'),
        options.cycles.map(({ id }) => id)
      )
    )
      errors.cycleId = 'Select an available admission period.';
    if (
      !has(
        reportFilterValues(request, 'boardIds'),
        available[1].map(({ boardId: id }) => id)
      )
    )
      errors.boardId = 'Select an available board.';
    if (
      !has(
        reportFilterValues(request, 'mediumIds'),
        available[2].map(({ mediumId: id }) => id)
      )
    )
      errors.mediumId = 'Select an available medium.';
    if (
      !has(
        reportFilterValues(request, 'standardIds'),
        available[3].map(({ standardId: id }) => id)
      )
    )
      errors.standardId = 'Select an available class.';
    if (
      !has(
        reportFilterValues(request, 'tracks'),
        available[4].map(({ track: id }) => id)
      )
    )
      errors.track = 'Select an available admission type.';
    if (
      !has(
        reportFilterValues(request, 'offeringIds'),
        available[5].map(({ id }) => id)
      )
    )
      errors.offeringId = 'Select an available offering.';
  }
  return errors;
}

export function reportExportInput(request: AdmissionReportRequest): AdmissionReportRequest {
  const { skipCount, maxResultCount, clientKey, ...scope } = request;
  return scope;
}

export function isReportAccessError(error: unknown) {
  return Boolean(
    error &&
    typeof error === 'object' &&
    'status' in error &&
    (error.status === 401 || error.status === 403)
  );
}
