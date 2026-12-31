import type { IExamType , IAssessmentType } from './type';


export const getExamTypeInitialValues = (editData?: IExamType | null) => ({
  examType: editData?.examType || '',
  description: editData?.description || '',
  category: editData?.category || '',
  status: editData?.status !== undefined && editData?.status !== null ? editData.status : 0,
  defaultTotalMarks:
    editData?.defaultTotalMarks !== undefined && editData?.defaultTotalMarks !== null
      ? editData.defaultTotalMarks
      : '',
  defaultWeightage:
    editData?.defaultWeightage !== undefined && editData?.defaultWeightage !== null
      ? editData.defaultWeightage
      : '',
  defaultGradeScaleId: editData?.defaultGradeScaleId || '',
});

export const getAssessmentTypeInitialValues = (
  editData: Partial<IAssessmentType> | null | undefined
) => ({
  assessmentType: editData?.assessmentType || '',
  description: editData?.description || '',
});
