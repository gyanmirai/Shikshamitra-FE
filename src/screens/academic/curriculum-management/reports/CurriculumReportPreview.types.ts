export interface AcademicReportRequestDto {
  reportType: string;
  format?: string | null;
  page?: number;
  pageSize?: number;
  filters?: {
    academicYearId?: string | null;
    classIds?: string[] | null;
    divisionIds?: string[] | null;
    subjectIds?: string[] | null;
    chapterIds?: string[] | null;
    statuses?: number[] | null;
    revisionRequired?: boolean | null;
  };
}

export interface PreviewColumn {
  id: string | null;
  label: string | null;
  align?: 'left' | 'center' | 'right';
  sortable?: boolean;
  wrap?: boolean;
}

export interface PreviewData {
  reportType: string | null;
  totalCount: number;
  page: number;
  pageSize: number;
  columns: PreviewColumn[] | null;
  rows: Record<string, string>[] | null;
}
