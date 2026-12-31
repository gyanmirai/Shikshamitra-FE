export interface IExamType {
  id: string;
  examType: string;
  description?: string;
  category?: string;
  status: number | string;
  defaultTotalMarks?: number | string;
  defaultWeightage?: number | string;
  defaultGradeScaleId?: string | null;
  usageCount?: number;
}

export interface IExamTypeFormProps {
  onStateChange?: (state: { dirty: boolean; busy: boolean }) => void;
  onClose: (e: unknown, isSubmit: boolean) => void;
  onSubmit: (values: IExamType) => void;
  data?: IExamType | null;
  isEdit?: boolean;
  existingNames?: Set<string>;
}

export interface IAssessmentType {
  id: number;
  assessmentType: string;
  description: string;
  status?: string;
}

export interface IAssessmentTypeFormProps {
  onClose: (e: unknown, isSubmit: boolean) => void;
  onSubmit: (values: IAssessmentType) => void;
  data?: IAssessmentType | null;
  isEdit?: boolean;
}
