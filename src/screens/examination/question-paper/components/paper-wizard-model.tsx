import * as Yup from 'yup';

import { PaperDetailsFormValues } from './steps/StepPaperDetails';
import { buildSubjectOptions } from '../../question-subject-options';

import type { WizardMode ,
  QuestionItem,
  CreationMode,
  SectionPattern,
  QuestionPaperMetadata,
  QuestionLibraryFilters,
} from '../types';

export const paperValidationSchema = Yup.object({
  paperTitle: Yup.string().required('Please enter a Paper Name.').min(3, 'Title is too short'),
  standardId: Yup.string().required('Please select a Class.'),
  subjectId: Yup.string().required('Please select a Subject.'),
  totalMarks: Yup.number()
    .typeError('Enter a valid number')
    .required('Total marks are required')
    .positive('Must be positive')
    .max(1000, 'Max 1000 marks'),
  durationMinutes: Yup.number()
    .typeError('Enter a valid number')
    .required('Duration is required')
    .min(10, 'Minimum 10 minutes')
    .max(480, 'Maximum 480 minutes'),
  creationMode: Yup.string().required(),
});

export const DEFAULT_LIBRARY_FILTERS: QuestionLibraryFilters = {
  keyword: '',
  chapterId: '',
  difficultyLevel: '',
  bloomLevel: '',
};

export function getPaperSections(
  response?: { sections?: SectionPattern[]; data?: { sections?: SectionPattern[] } } | null
): SectionPattern[] {
  return response?.sections || response?.data?.sections || [];
}

export function toSectionsPayload(sections: SectionPattern[]) {
  return sections.map((section, index) => ({
    ...(section.id && !section.id.startsWith('sec-') ? { id: section.id } : {}),
    sectionName: section.sectionName,
    instructions: section.instructions || '',
    marks: Number(section.marks) || 0,
    sortOrder: index + 1,
    questionType: section.questionType ?? null,
    questionCount: section.questionCount ?? null,
    marksPerQuestion: section.marksPerQuestion ?? null,
  }));
}

export function getQuestionSectionId(question: Partial<QuestionItem>): string | undefined {
  return (
    question?.questionPaperSectionId ||
    question?.paperSectionId ||
    question?.sectionId ||
    question?.section?.id
  );
}

export function toSectionKey(sectionId: unknown): string | undefined {
  return typeof sectionId === 'string' && sectionId ? sectionId.toLowerCase() : undefined;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!error || typeof error !== 'object' || !('data' in error)) return fallback;
  const { data } = error;
  if (typeof data === 'string' && data.trim()) return data;
  if (!data || typeof data !== 'object') return fallback;
  if ('detail' in data && typeof data.detail === 'string' && data.detail.trim()) return data.detail;
  if ('title' in data && typeof data.title === 'string' && data.title.trim()) return data.title;
  if ('errors' in data && data.errors && typeof data.errors === 'object') {
    const messages = Object.values(data.errors).flatMap((value) =>
      Array.isArray(value) ? value : [value]
    );
    if (messages.length > 0) return messages.join(' ');
  }
  return fallback;
}

export const initialDetailsValues = (academicYearId?: string): PaperDetailsFormValues => ({
  academicYearId: academicYearId || '',
  paperTitle: '',
  standardId: '',
  subjectId: '',
  examId: '',
  totalMarks: 50,
  durationMinutes: 120,
  creationMode: 'Hybrid' as CreationMode,
  generalInstructions: 'All questions are compulsory unless internal choice is provided.',
});

export interface CreatePaperWizardProps {
  open: boolean;
  mode: WizardMode;
  /** Existing paper for edit/review modes; also used to prefill a duplicate in create mode. */
  paper: QuestionPaperMetadata | null;
  onClose: () => void;
  /** Navigate the wizard to a specific step when opened (e.g. review mode → questions). */
  initialStep?: number;
  /** Called with the API response right after a paper is created in create mode. */
  onPaperCreated?: (created: QuestionPaperMetadata) => void;
}

export { buildSubjectOptions };
