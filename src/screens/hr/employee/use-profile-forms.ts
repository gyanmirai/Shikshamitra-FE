import { useFormik } from 'formik';
import { shikshaMitraToast } from 'src/components/toast';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import {
  useUpdateEmployeeMutation,
  useUpdateFamilyInformationMutation,
  useUpdateExperienceInformationMutation,
  useUpdateAdditionalInformationMutation,
  useUpdateReportingManagerByEmployeeIdMutation,
} from 'src/redux/hr/employeeApi';

import { infoValidations } from './employee-form-validation';
import { buildWorkExperiencePayload } from './work-experience-payload';
import {
  buildFamilyInfoRequest,
  personalInfoRequestBody,
  buildProfilePersonalInfoUpdatePayload,
} from './personal-info-update-payload';
import {
  payrollInitialValues,
  workExperienceInitialValues,
  familyInformationInitialValues,
  additionalDetailsInitialValues,
  personalInformationInitialValues,
  assignReportingManagerInitialValues,
} from './employee-form';

import type { SaveProfileCard } from './employee-form-fields/profile-card-actions';

function reportSaveError(error: unknown, setStatus?: (status: string) => void) {
  const failure = error as { status?: number; data?: { message?: string }; error?: string } | null;
  if (setStatus && (failure?.status === 412 || failure?.status === 428)) {
    setStatus('conflict');
  } else {
    shikshaMitraToast.error({
      message: failure?.data?.message || failure?.error || 'Failed to save staff details',
    });
  }
  return false;
}

// Each tab owns its own saved values, live draft and pending submission.
// A save may finish after navigation and must only update the originating form.
export function useProfileForms(id: string | undefined, activeTabIndex: number) {
  const [updateEmployee] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateEmployeeMutation,
    popupConfig: { error: false },
  });

  const [updateFamilyInfo] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateFamilyInformationMutation,
    popupConfig: { error: false },
  });

  const [updateExperienceInfo] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateExperienceInformationMutation,
    popupConfig: { error: false },
  });

  const [updateAdditionalInfo] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateAdditionalInformationMutation,
    popupConfig: { error: false },
  });

  const [updateReportingManager] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateReportingManagerByEmployeeIdMutation,
    popupConfig: { error: false },
  });

  const personal = useFormik({
    initialValues: personalInformationInitialValues(),
    validationSchema: infoValidations[0],
    onSubmit: () => undefined,
  });

  const family = useFormik({
    initialValues: familyInformationInitialValues(),
    validationSchema: infoValidations[1],
    onSubmit: () => undefined,
  });

  const saveProfileCard: SaveProfileCard = async (values) => {
    if (!id) return false;
    try {
      if (activeTabIndex === 0) {
        const data = buildProfilePersonalInfoUpdatePayload(values, {
          initialValues: personal.initialValues,
        });
        const body = personalInfoRequestBody(
          data,
          values.photoFile,
          personal.initialValues.photoFile
        );
        await updateEmployee({ id, body }).unwrap();
        shikshaMitraToast.success({ message: 'Staff details updated successfully' });
        return true;
      }
      if (activeTabIndex === 1) {
        const saved = await updateFamilyInfo({
          ...buildFamilyInfoRequest(values, id),
          revision: values.familyRevision,
        }).unwrap();
        shikshaMitraToast.success({ message: 'Family details updated successfully' });
        return { familyRevision: saved?.revision ?? '' };
      }
      return false;
    } catch (error) {
      return reportSaveError(error, activeTabIndex === 1 ? family.setStatus : undefined);
    }
  };

  const additional = useFormik({
    initialValues: additionalDetailsInitialValues(),
    validationSchema: infoValidations[2],
    onSubmit: async (details) => {
      if (!id) return false;
      try {
        await updateAdditionalInfo({
          employeeId: id,
          body: {
            bplCardNo: details.bplCardNo,
            personWithDisability: details.personWithDisability === 'Yes',
            secondLanguage: details.secondLanguage,
            isLibraryMember: details.libraryMember,
            isTransportMember: details.transportMember,
          },
        }).unwrap();
        shikshaMitraToast.success({ message: 'Additional details updated successfully' });
        return true;
      } catch (error) {
        return reportSaveError(error);
      }
    },
  });

  const work = useFormik({
    initialValues: workExperienceInitialValues(),
    validationSchema: infoValidations[3],
    onSubmit: async (values, { resetForm, setStatus }) => {
      if (!id) return false;
      try {
        const saved = await updateExperienceInfo({
          employeeId: id,
          revision: values.experienceRevision,
          body: values.experiences.map(buildWorkExperiencePayload),
        }).unwrap();
        resetForm({ values: { ...values, experienceRevision: saved?.revision ?? '' } });
        shikshaMitraToast.success({ message: 'Work experience updated successfully' });
        return true;
      } catch (error) {
        return reportSaveError(error, setStatus);
      }
    },
  });

  const payroll = useFormik({
    initialValues: payrollInitialValues(),
    validationSchema: infoValidations[4],
    onSubmit: () => undefined,
  });

  const reporting = useFormik({
    initialValues: assignReportingManagerInitialValues(),
    validationSchema: infoValidations[5],
    onSubmit: async (values) => {
      if (!id) return false;
      try {
        await updateReportingManager({
          id,
          body: {
            reportingManagerId: values.reportingManager,
            reportingManagerKind: values.reportingManagerKind ?? 'Employee',
          },
        }).unwrap();
        shikshaMitraToast.success({ message: 'Reporting manager updated successfully' });
        return true;
      } catch (error) {
        return reportSaveError(error);
      }
    },
  });

  const formik = [personal, family, additional, work, payroll, reporting][activeTabIndex];
  return { formik, saveProfileCard };
}
