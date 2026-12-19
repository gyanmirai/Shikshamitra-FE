import type { FormikProps } from 'formik';
import type { SeatingPlanGroupDto } from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/seat-allocation-v2.types';

import { buildWorkflowUrl, getInitialValues } from './workflow-config';

import type { GuidedSeatingValues } from './types';

interface Args {
  pathname: string;
  query: string;
  seatingPlanId?: string;
  formik: FormikProps<GuidedSeatingValues>;
  manualPreviousRoomIds: { current: string[] };
  resetPreview: () => void;
}

export function createWorkflowNavigation({
  pathname,
  query,
  seatingPlanId,
  formik,
  manualPreviousRoomIds,
  resetPreview,
}: Args) {
  const navigate = (step: number, planId: string | null = seatingPlanId ?? null) => {
    window.history.replaceState(null, '', buildWorkflowUrl(pathname, query, step, planId));
  };
  const openPlan = (plan: SeatingPlanGroupDto) => {
    manualPreviousRoomIds.current = plan.selectedRoomIds;
    formik.setValues({
      ...getInitialValues(plan),
      notifyStudents: formik.values.notifyStudents,
      notifyParents: formik.values.notifyParents,
      notifyTeachers: formik.values.notifyTeachers,
      sendEmail: formik.values.sendEmail,
    });
    resetPreview();
    navigate(1, plan.seatingPlanId);
  };
  const startNewPlan = () => {
    manualPreviousRoomIds.current = [];
    formik.setValues({
      ...getInitialValues(),
      notifyStudents: formik.values.notifyStudents,
      notifyParents: formik.values.notifyParents,
      notifyTeachers: formik.values.notifyTeachers,
      sendEmail: formik.values.sendEmail,
    });
    resetPreview();
    navigate(0, null);
  };
  return { navigate, openPlan, startNewPlan };
}
