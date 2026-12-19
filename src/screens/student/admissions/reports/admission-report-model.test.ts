import type {
  AdmissionReportOptions,
  AdmissionReportRequest,
} from 'src/redux/student/admissions/admission-reports-api';

import { it, expect, describe } from 'vitest';

import {
  canQueueReport,
  reportExportInput,
  validateReportRequest,
  readReportHistoryState,
  latestReportHistoryUrl,
} from './admission-report-model';

const options: AdmissionReportOptions = {
  reportTypes: ['Inquiry', 'Documents'],
  canGenerate: true,
  cycles: [
    { id: 'cycle-1', name: 'Main intake' },
    { id: 'cycle-2', name: 'Late intake' },
  ],
  offerings: [
    {
      id: 'grade-1',
      name: 'Grade 1',
      cycleId: 'cycle-1',
      boardId: 'board',
      mediumId: 'medium',
      standardId: 'first',
      track: 0,
    },
    {
      id: 'grade-2',
      name: 'Grade 2',
      cycleId: 'cycle-2',
      boardId: 'board',
      mediumId: 'medium',
      standardId: 'second',
      track: 0,
    },
  ],
  counsellors: [],
  documentSections: ['admissions'],
};

const inquiry: AdmissionReportRequest = { academicYearId: 'year-1', reportType: 'Inquiry' };

describe('admission report requests', () => {
  it('shows new jobs regardless of the previous history filters', () => {
    expect(
      latestReportHistoryUrl(
        '/reports',
        'view=picker&type=Documents&search=expired&page=4&size=50&sort=status&direction=asc'
      )
    ).toBe('/reports?size=50');
  });
  it('restores history paging, filters and sort from a report picker URL', () => {
    expect(
      readReportHistoryState(
        new URLSearchParams(
          'view=picker&type=Documents&search=ready&page=2&size=50&sort=creationTime&direction=asc'
        )
      )
    ).toEqual({
      reportType: 'Documents',
      search: 'ready',
      page: 2,
      pageSize: 50,
      sorts: [{ column: 'creationTime', direction: 'asc' }],
    });
  });
  it('ignores old history sorts for removed columns', () => {
    expect(readReportHistoryState(new URLSearchParams('sort=expiresAt')).sorts).toEqual([]);
  });

  it('permits an overview workbook with current queue counts and no dated activity', () => {
    expect(
      canQueueReport('Overview', {
        columns: [],
        rows: [],
        totalCount: 0,
        summary: { 'Currently awaiting decision': 3 },
      })
    ).toBe(true);
    expect(
      canQueueReport('Overview', {
        columns: [],
        rows: [],
        totalCount: 0,
        summary: { Inquiries: 0 },
      })
    ).toBe(false);
    expect(canQueueReport('Inquiry', { columns: [], rows: [], totalCount: 0 })).toBe(false);
  });
  it('requires an explicit permitted document section', () => {
    expect(
      validateReportRequest({ ...inquiry, reportType: 'Documents' }, options).documentSection
    ).toBeTruthy();
    expect(
      validateReportRequest(
        { ...inquiry, reportType: 'Documents', documentSection: 'admissions' },
        options
      ).documentSection
    ).toBeUndefined();
  });
  it('rejects reversed and invalid report date ranges while allowing a single bound', () => {
    expect(validateReportRequest({ ...inquiry, from: '2026-12-06' }, options).from).toBeUndefined();
    expect(
      validateReportRequest({ ...inquiry, from: '2026-12-06', to: '2026-10-06' }, options).from
    ).toBeTruthy();
    expect(
      validateReportRequest({ ...inquiry, from: '2026-12-32', to: '2026-12-06' }, options).from
    ).toBeTruthy();
    expect(
      validateReportRequest({ ...inquiry, from: '2026-12-06', to: '2026-12-06' }, options).from
    ).toBeUndefined();
  });

  it('rejects restored report filters that no longer match permitted scope', () => {
    expect(
      validateReportRequest({ ...inquiry, cycleId: 'cycle-1', offeringId: 'grade-2' }, options)
        .offeringId
    ).toBeTruthy();
    expect(
      validateReportRequest({ ...inquiry, reportType: 'Overview' }, options).reportType
    ).toBeTruthy();
    expect(
      validateReportRequest(
        { ...inquiry, reportType: 'Documents', documentSection: 'setup' },
        options
      ).documentSection
    ).toBeTruthy();
  });

  it('exports the filtered result in preview order across every preview page', () => {
    expect(
      reportExportInput({
        ...inquiry,
        search: 'Asha',
        sorting: 'Inquiry date desc',
        source: 0,
        isTransferred: false,
        skipCount: 25,
        maxResultCount: 25,
        clientKey: 'original-key',
      })
    ).toEqual({
      academicYearId: 'year-1',
      reportType: 'Inquiry',
      search: 'Asha',
      sorting: 'Inquiry date desc',
      source: 0,
      isTransferred: false,
    });
  });
});
