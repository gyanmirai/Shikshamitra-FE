import type { FormikProps } from 'formik';

import { useMemo, useCallback } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { useGetBoardsQuery } from 'src/redux/board/boardApi';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { compressExplicitAcademicSelection } from 'src/utils/academicHierarchyUtils';
import { buildUserScopeBulkAssignPayload } from 'src/utils/userScopeBulkAssignPayload';
import {
  useUpdateEmployeeMutation,
  useAddAccessControlMutation,
  useAddBasicInformationMutation,
  useUpdateFamilyInformationMutation,
  useUpdateAdditionalInformationMutation,
  useUpdateExperienceInformationMutation,
  useUpdateReportingManagerByEmployeeIdMutation,
} from 'src/redux/hr/employeeApi';

import { buildWorkExperiencePayload } from './work-experience-payload';
import { applyEmployeeCreateResponseToFormValues } from './employee-form-state';
import {
  getEmployeeUserId,
  getSavedEmployeeId,
  getResolvedEmployeeIdentity,
} from './employee-form-steps';
import {
  buildFamilyInfoRequest,
  personalInfoRequestBody,
  buildPersonalInfoCreatePayload,
  buildProfilePersonalInfoUpdatePayload,
} from './personal-info-update-payload';

import type { EmployeeEditRecord } from './types';
import type { EmployeeFormValues } from './employee-form-initial-values';

export function useEmployeeFormCommands({
  previousEmploymentId,
  editData,
  activeStep,
  currentYear,
  setCreatedEmployeeId,
}: {
  editData?: EmployeeEditRecord | null;
  previousEmploymentId?: string;
  activeStep: number;
  currentYear?: { id?: string } | null;
  setCreatedEmployeeId: (id: string) => void;
}) {
  const [addEmployee] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddBasicInformationMutation,
    isThrowError: true,
    popupConfig: { error: false },
  });
  const [updateFamilyInfo] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateFamilyInformationMutation,
    isThrowError: true,
    popupConfig: { error: false },
  });
  const [updateAdditionalInfo] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateAdditionalInformationMutation,
    isThrowError: true,
    popupConfig: { error: false },
  });
  const [updateExperienceInfo] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateExperienceInformationMutation,
    isThrowError: true,
    popupConfig: { error: false },
  });
  const [updateEmployee] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateEmployeeMutation,
    isThrowError: true,
    popupConfig: { error: false },
  });

  const [updateReportingManager] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateReportingManagerByEmployeeIdMutation,
    isThrowError: true,
    popupConfig: { error: false },
  });

  const [addAccessControl] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddAccessControlMutation,
    popupConfig: { error: false },
  });
  const {
    data: academicPermissionBoardsData,
    currentData: currentAcademicPermissionBoardsData,
    isFetching: academicPermissionBoardsFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetBoardsQuery,
    options: { skip: activeStep !== 7 },
  });
  const activeAcademicPermissionBoardsData =
    currentAcademicPermissionBoardsData ??
    (!academicPermissionBoardsFetching ? academicPermissionBoardsData : undefined);
  const allBoardsForAcademicPermission = useMemo(
    () =>
      activeAcademicPermissionBoardsData?.items?.filter(
        (board: { academicYearId?: string }) => board.academicYearId === currentYear?.id
      ),
    [activeAcademicPermissionBoardsData?.items, currentYear?.id]
  );

  const handleBasicInformation = useCallback(
    async (values: EmployeeFormValues, formik: FormikProps<EmployeeFormValues>) => {
      if (!values.employeeId) {
        const body = buildPersonalInfoCreatePayload(values, previousEmploymentId);
        const formData = new FormData();
        formData.append('Data', JSON.stringify(body));

        if (values.photoFile instanceof File) {
          formData.append('ProfilePicture', values.photoFile);
        }

        const resp = await addEmployee({ body: formData }).unwrap();
        const nextValues = applyEmployeeCreateResponseToFormValues(formik.values, resp);
        setCreatedEmployeeId(nextValues.employeeId);
        formik.setFieldValue('employeeId', nextValues.employeeId);
        formik.setFieldValue('userId', nextValues.userId);
        return getResolvedEmployeeIdentity(nextValues, editData);
      }
      return getResolvedEmployeeIdentity(values, editData);
    },
    [addEmployee, editData, previousEmploymentId, setCreatedEmployeeId]
  );

  const handleFamilyInformation = useCallback(
    async (values: EmployeeFormValues) => {
      const employeeId = getSavedEmployeeId(values, editData);
      if (!employeeId) {
        throw new Error('Staff must be saved before family information can be updated.');
      }

      const res = await updateFamilyInfo({
        ...buildFamilyInfoRequest(values, employeeId),
        revision: values.familyRevision,
      }).unwrap();
      return res;
    },
    [editData, updateFamilyInfo]
  );

  const handleAdditionalDetails = useCallback(
    async (values: EmployeeFormValues) => {
      const employeeId = getSavedEmployeeId(values, editData);
      if (!employeeId) {
        throw new Error('Staff must be saved before additional details can be updated.');
      }

      const res = await updateAdditionalInfo({
        employeeId,
        body: {
          bplCardNo: values.bplCardNo,
          personWithDisability: values.personWithDisability === 'Yes',
          secondLanguage: values.secondLanguage,
          isLibraryMember: values.libraryMember,
          isTransportMember: values.transportMember,
        },
      }).unwrap();
      return res;
    },
    [editData, updateAdditionalInfo]
  );

  const handleWorkExperience = useCallback(
    async (values: EmployeeFormValues) => {
      const employeeId = getSavedEmployeeId(values, editData);
      if (!employeeId) {
        throw new Error('Staff must be saved before work experience can be updated.');
      }

      const res = await updateExperienceInfo({
        employeeId,
        body: values.experiences.map(buildWorkExperiencePayload),
        revision: values.experienceRevision,
      }).unwrap();
      return res;
    },
    [editData, updateExperienceInfo]
  );
  const handleUpdateEmployee = useCallback(
    async (
      values: Record<string, unknown>,
      formik: { initialValues: { photoFile?: File | null; panNo?: string; adharNo?: string } },
      id: string
    ) => {
      const body = buildProfilePersonalInfoUpdatePayload(values, {
        initialValues: formik.initialValues,
      });

      const res = await updateEmployee({
        id,
        body: personalInfoRequestBody(body, values.photoFile, formik.initialValues.photoFile),
      }).unwrap();

      return res;
    },
    [updateEmployee]
  );

  const handleReportingManager = useCallback(
    async (values: EmployeeFormValues) => {
      const employeeId = getSavedEmployeeId(values, editData);
      if (!employeeId) {
        throw new Error('Staff must be saved before reporting manager can be updated.');
      }

      const res = await updateReportingManager({
        id: employeeId,
        body: {
          reportingManagerId: values?.reportingManager,
          reportingManagerKind: values?.reportingManagerKind ?? 'Employee',
        },
      }).unwrap();
      return res;
    },
    [editData, updateReportingManager]
  );

  const handleAcademicPermission = useCallback(
    async (values: EmployeeFormValues, formik: FormikProps<EmployeeFormValues>) => {
      const userId = getEmployeeUserId(values, editData);
      const employeeId = getSavedEmployeeId(values, editData);
      if (!employeeId) {
        throw new Error('Staff must be saved before academic permissions can be updated.');
      }
      if (!userId) {
        shikshaMitraToast.info({
          message: 'Academic permission was skipped because this staff member has no linked user.',
        });
        return null;
      }
      if (!currentYear?.id) {
        throw new Error('Academic year is required to save academic permissions.');
      }
      if (!allBoardsForAcademicPermission?.length) {
        throw new Error('Academic hierarchy is required to save academic permissions.');
      }

      const normalizedSelection = compressExplicitAcademicSelection(
        values.academicPermission,
        allBoardsForAcademicPermission
      );
      formik.setFieldValue('academicPermissionSelectedData', normalizedSelection, false);

      const res = await addAccessControl({
        ...buildUserScopeBulkAssignPayload({
          academicYearId: currentYear.id,
          userIds: [userId],
          selection: values.academicPermission,
          allBoards: allBoardsForAcademicPermission,
        }),
        employeeId,
      }).unwrap();
      return res;
    },
    [addAccessControl, allBoardsForAcademicPermission, currentYear?.id, editData]
  );

  return {
    allBoardsForAcademicPermission,
    academicPermissionBoardsFetching,
    handleBasicInformation,
    handleFamilyInformation,
    handleAdditionalDetails,
    handleWorkExperience,
    handleUpdateEmployee,
    handleReportingManager,
    handleAcademicPermission,
  };
}
