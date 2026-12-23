import type { FormikProps } from 'formik';

import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { normalizeHrFailure, staffCreationSetupMessage } from 'src/screens/hr/recovery/hr-failure';

import { getEmployeeUserId } from './employee-form-steps';

import type { EmployeeEditRecord } from './types';
import type { EmployeeFormValues } from './employee-form-initial-values';
import type { useEmployeeFormCommands } from './use-employee-form-commands';

interface StaffSectionSave {
  step: number;
  values: EmployeeFormValues;
  formik: FormikProps<EmployeeFormValues>;
  editData?: EmployeeEditRecord | null;
  commands: ReturnType<typeof useEmployeeFormCommands>;
  saveInPlace: boolean;
}

// Only acknowledge the section after its request succeeds. Carry the returned revision
// into the next draft without letting an unrelated background read supply it.
export async function saveStaffSection({
  step,
  values,
  formik,
  editData,
  commands,
  saveInPlace,
}: StaffSectionSave) {
  const baseline = {
    ...formik.values,
    employeeId: values.employeeId,
    userId: getEmployeeUserId(values, editData) || formik.values.userId,
  };
  const success = (text: string) => (saveInPlace ? text : undefined);
  let message: string | undefined;
  switch (step) {
    case 0: {
      const id = editData?.id || values.employeeId;
      message = success(id ? 'Staff details updated successfully' : 'Staff added successfully');
      if (id) {
        await commands.handleUpdateEmployee(values, formik, id);
      } else {
        const identity = await commands.handleBasicInformation(values, formik);
        baseline.employeeId = identity.employeeId;
        baseline.userId = identity.userId || formik.values.userId;
      }
      baseline.photoFile = null;
      break;
    }
    case 1: {
      const saved = await commands.handleFamilyInformation(values);
      baseline.familyRevision = saved?.revision ?? values.familyRevision;
      message = success('Family information updated successfully');
      break;
    }
    case 2:
      await commands.handleAdditionalDetails(values);
      message = 'Additional details updated successfully';
      break;
    case 3:
    case 5:
      // Documents and inline payroll own their writes.
      break;
    case 4: {
      const saved = await commands.handleWorkExperience(values);
      baseline.experienceRevision = saved?.revision ?? values.experienceRevision;
      message = success('Work experience updated successfully');
      break;
    }
    case 6:
      await commands.handleReportingManager(values);
      message = success('Reporting manager updated successfully');
      break;
    case 7:
      await commands.handleAcademicPermission(values, formik);
      message = saveInPlace
        ? 'Academic permissions updated successfully'
        : `Staff ${editData ? 'updated' : 'added'} successfully`;
      break;
    default:
      throw new Error('Unknown staff step.');
  }
  return { baseline, message };
}

export function staffSaveFailure(error: unknown, creatingStaff: boolean) {
  const status = (error as { status?: number } | null)?.status;
  if (status === 412 || status === 428) {
    return {
      showRecovery: false,
      message: 'Someone updated this record. Keep a copy of your changes and reload before saving.',
    };
  }
  const failure = normalizeHrFailure(error);
  if (failure.kind === 'unconfirmed') {
    return {
      showRecovery: creatingStaff,
      message:
        'We could not confirm the save. Check the staff directory before retrying to avoid a duplicate.',
    };
  }
  const setupMessage = creatingStaff
    ? staffCreationSetupMessage(parseApiProblemDetail(error).errorCode)
    : undefined;
  return { showRecovery: Boolean(setupMessage), message: setupMessage ?? failure.message };
}
