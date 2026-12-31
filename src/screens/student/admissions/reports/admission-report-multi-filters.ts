import type {
  AdmissionReportRequest,
  AdmissionReportOffering,
  AdmissionInquiryReportFilters,
  AdmissionDecisionReportFilters,
  AdmissionDocumentReportFilters,
  AdmissionApplicationReportFilters,
} from 'src/redux/student/admissions/admission-reports-api';

const sharedScopeFields = {
  cycleId: 'cycleIds',
  boardId: 'boardIds',
  mediumId: 'mediumIds',
  standardId: 'standardIds',
  track: 'tracks',
  offeringId: 'offeringIds',
} as const;

export const inquiryFilterFields = {
  ...sharedScopeFields,
  source: 'sources',
  inquiryStatus: 'inquiryStatuses',
  followUp: 'followUps',
} as const;

export const applicationFilterFields = {
  ...sharedScopeFields,
  applicationStatus: 'statuses',
  pendingWith: 'pendingWith',
  dateBy: 'dateFields',
} as const;

export const decisionFilterFields = {
  ...sharedScopeFields,
  decisionStatus: 'outcomes',
  finalizationStatus: 'finalizationStatuses',
  activationStatus: 'activationStatuses',
  dateBy: 'dateFields',
} as const;

export const documentFilterFields = {
  ...sharedScopeFields,
  documentStatus: 'statuses',
  required: 'requirements',
} as const;

export const overviewFilterFields = sharedScopeFields;

export type AdmissionMultiFilter =
  | keyof AdmissionInquiryReportFilters
  | keyof AdmissionApplicationReportFilters
  | keyof AdmissionDecisionReportFilters
  | keyof AdmissionDocumentReportFilters;
type FilterValue = string | number;

const scopeFields = [
  'cycleId',
  'boardId',
  'mediumId',
  'standardId',
  'track',
  'offeringId',
] as const;
const legacyFieldEntries = Object.entries({
  ...inquiryFilterFields,
  ...applicationFilterFields,
  ...decisionFilterFields,
  ...documentFilterFields,
}) as [
  (
    | keyof typeof inquiryFilterFields
    | keyof typeof applicationFilterFields
    | keyof typeof decisionFilterFields
    | keyof typeof documentFilterFields
  ),
  AdmissionMultiFilter,
][];

export function usesReportCheckboxes(type: AdmissionReportRequest['reportType']) {
  return (
    type === 'Applications' ||
    type === 'Inquiry' ||
    type === 'Decisions' ||
    type === 'Documents' ||
    type === 'Overview'
  );
}

function reportFilterKey(type: AdmissionReportRequest['reportType']) {
  if (type === 'Applications') return 'applicationFilters';
  if (type === 'Decisions') return 'decisionFilters';
  if (type === 'Documents') return 'documentFilters';
  if (type === 'Overview') return 'overviewFilters';
  return 'inquiryFilters';
}

export function reportFilterValues(request: AdmissionReportRequest, field: AdmissionMultiFilter) {
  const filterValues = request[reportFilterKey(request.reportType)];
  const selected = (filterValues as Partial<Record<AdmissionMultiFilter, FilterValue[]>> | null)?.[
    field
  ];
  if (Array.isArray(selected)) return selected;
  if (field === 'requirements')
    return request.required == null ? [] : [request.required ? 'required' : 'optional'];
  const legacyField =
    request.reportType === 'Documents' && field === 'statuses'
      ? 'documentStatus'
      : legacyFieldEntries.find(([, key]) => key === field)?.[0];
  const legacyValue = legacyField && request[legacyField];
  return typeof legacyValue === 'string' || typeof legacyValue === 'number' ? [legacyValue] : [];
}

function offeringValue(offering: AdmissionReportOffering, field: (typeof scopeFields)[number]) {
  return field === 'offeringId' ? offering.id : offering[field];
}

export function reportScopeOfferings(
  request: AdmissionReportRequest,
  offerings: AdmissionReportOffering[]
) {
  const available = [offerings];
  scopeFields.forEach((field) => {
    const selected = reportFilterValues(request, sharedScopeFields[field]);
    const previous = available[available.length - 1];
    available.push(
      selected.length
        ? previous.filter((offering) => selected.includes(offeringValue(offering, field)))
        : previous
    );
  });
  return available;
}

export function updateReportFilter(
  request: AdmissionReportRequest,
  field: AdmissionMultiFilter,
  selected: FilterValue[],
  offerings: AdmissionReportOffering[]
): AdmissionReportRequest {
  const filterKey = reportFilterKey(request.reportType);
  const nextFilters = { ...request[filterKey], [field]: selected };
  const next: AdmissionReportRequest = {
    ...request,
    [filterKey]: nextFilters,
  };
  const legacyField =
    request.reportType === 'Documents' && field === 'statuses'
      ? 'documentStatus'
      : legacyFieldEntries.find(([, key]) => key === field)?.[0];
  if (legacyField) delete next[legacyField];
  if (field === 'documentTypes') delete next.documentType;
  if (field === 'stageNames') delete next.stage;
  const changedScopeIndex = scopeFields.findIndex((key) => sharedScopeFields[key] === field);
  if (changedScopeIndex === -1) return next;

  let allowed = reportScopeOfferings(next, offerings)[changedScopeIndex + 1];
  scopeFields.slice(changedScopeIndex + 1).forEach((downstream) => {
    const filter = sharedScopeFields[downstream];
    const current = reportFilterValues(next, filter);
    if (!current.length) return;
    const availableValues = new Set(allowed.map((offering) => offeringValue(offering, downstream)));
    const remaining = current.filter((value) => availableValues.has(value));
    if (remaining.length !== current.length) {
      delete next[downstream];
      Object.assign(nextFilters, { [filter]: remaining });
    }
    if (remaining.length) {
      allowed = allowed.filter((offering) =>
        remaining.includes(offeringValue(offering, downstream))
      );
    }
  });
  return next;
}
