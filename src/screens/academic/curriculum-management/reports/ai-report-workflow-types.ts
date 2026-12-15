import type {
  AcademicReportPreview,
  AcademicDynamicReportSpec,
} from 'src/redux/academicAPI/AcademicReportApi';

export type AiReportStage =
  | 'idle'
  | 'planning'
  | 'clarifying'
  | 'previewing'
  | 'planned'
  | 'generating'
  | 'queued'
  | 'processing'
  | 'ready'
  | 'failed';

type AcademicSelection = { id?: string; name?: string };

export interface AiReportAcademicContext {
  currentYear?: AcademicSelection;
  currentBoard?: AcademicSelection;
  currentMedium?: AcademicSelection;
}

export interface AiReportReview {
  plan: AcademicDynamicReportSpec;
  preview: AcademicReportPreview;
  permissionSummary: string;
  assumptions: string[];
  confidence: number;
}
