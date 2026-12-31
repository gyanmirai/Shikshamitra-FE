'use client';

import type { Medium } from 'src/types/school';
import type { RootState } from 'src/redux/store';

import { useMemo } from 'react';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useGetSubjectLookupQuery } from 'src/redux/academicAPI/CurriculumManagementApi/Setting/Core-SubjectApi';
import {
  useGetElectiveGroupsQuery,
  useAddElectiveGroupMutation,
  useUpdateElectiveGroupMutation,
  useCheckElectiveGroupDuplicateMutation,
} from 'src/redux/academicAPI/CurriculumManagementApi/Setting/Elective-GroupApi';

import { getElectiveSubjectInitialValues } from '../components/initialValues';
import { electiveSubjectValidationSchema } from '../components/validationSchema';

import type { IElectiveSubject, IElectiveSubjectFormProps } from '../type';

export const useElectiveSubjectForm = ({
  onClose,
  editData,
}: Omit<IElectiveSubjectFormProps, 'open'>) => {
  const { currentMedium } = useSelector((state: RootState) => state.globalState);

  const [addElectiveGroup, { isLoading: isAddLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddElectiveGroupMutation,
  });

  const [updateElectiveGroup, { isLoading: isUpdateLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateElectiveGroupMutation,
  });

  const [checkElectiveGroupDuplicate, { isLoading: isDuplicateCheckLoading }] = useQueryAndMutation(
    {
      type: 'mutation',
      currentQueryAndMutation: useCheckElectiveGroupDuplicateMutation,
    }
  );

  const { data: subjectData, isLoading: isSubjectLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetSubjectLookupQuery,
    params: { academicMediumId: (currentMedium as Medium)?.id, includeArchived: false },
    options: {
      skip: !(currentMedium as Medium)?.id,
      refetchOnMountOrArgChange: 60,
    },
  });

  const { data: electiveGroupsData } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetElectiveGroupsQuery,
    params: { academicMediumId: (currentMedium as Medium)?.id, includeArchived: false },
    options: {
      skip: !(currentMedium as Medium)?.id,
      // The elective group list is already loaded (and kept fresh via tag
      // invalidation) by the parent table. Avoid forcing a duplicate
      // network fetch every time this form mounts (e.g. on dialog open).
      refetchOnMountOrArgChange: false,
    },
  });

  const existingNames = useMemo(
    () =>
      new Set<string>(
        (electiveGroupsData ?? [])
          .filter((group: { id: string; name: string }) => group.id !== editData?.id)
          .map((group: { id: string; name: string }) => group.name.trim().toLowerCase())
      ),
    [editData?.id, electiveGroupsData]
  );

  const activeSubjectData = useMemo(
    () =>
      (subjectData || []).filter(
        (subject: { id: string; name: string; status: number | string }) => {
          const selectedInEdit = editData?.subjects?.some((item) => item.id === subject.id);
          return (
            selectedInEdit ||
            subject.status === 0 ||
            subject.status === 'Active' ||
            subject.status == null
          );
        }
      ),
    [editData?.subjects, subjectData]
  );

  const initialValues = useMemo(() => getElectiveSubjectInitialValues(editData), [editData]);
  const areSubjectsLocked = Boolean(
    editData && (editData.canModifySubjects === false || editData.isUsed)
  );

  const formik = useFormik({
    initialValues,
    validationSchema: electiveSubjectValidationSchema(existingNames, editData),
    onSubmit: async (values) => {
      try {
        const subjectIds = areSubjectsLocked
          ? editData?.subjects.map((subject) => subject.id) || []
          : values.subjectIds;
        const duplicateResult = await checkElectiveGroupDuplicate({
          academicMediumId: (currentMedium as Medium).id,
          body: {
            name: values.name.trim(),
            subjectIds,
            excludeElectiveGroupId: editData?.id,
          },
        }).unwrap();

        if (duplicateResult?.hasExactDuplicate || duplicateResult?.hasSameSubjectCombination) {
          const duplicateMessage = duplicateResult?.hasExactDuplicate
            ? 'An elective group with this name already exists.'
            : 'An elective group with the same subject combination already exists.';
          shikshaMitraToast.warning({
            message: duplicateMessage,
          });
          return;
        }

        if (editData) {
          const payload = {
            academicMediumId: (currentMedium as Medium).id,
            id: (editData as IElectiveSubject).id,
            body: {
              name: values.name.trim(),
              color: values.color,
              subjectIds,
              groupType: values.groupType,
              description: values.description,
              status: statusToNumber(values.status),
              sortOrder: values.sortOrder === '' ? null : Number(values.sortOrder),
            },
          };
          await updateElectiveGroup(payload).unwrap();
          shikshaMitraToast.success({
            message: `"${values.name}" Elective Group updated successfully`,
          });
        } else {
          const payload = {
            academicMediumId: (currentMedium as Medium).id,
            body: {
              name: values.name.trim(),
              color: values.color,
              subjectIds: values.subjectIds,
              groupType: values.groupType,
              description: values.description,
              status: statusToNumber(values.status),
              sortOrder: values.sortOrder === '' ? null : Number(values.sortOrder),
            },
          };
          await addElectiveGroup(payload).unwrap();
          shikshaMitraToast.success({
            message: `"${values.name}" Elective Group added successfully`,
          });
        }
        onClose(null, true);
      } catch (error) {
        console.error('Failed to save subject', error);
      }
    },
  });

  return {
    formik,
    subjectData: activeSubjectData,
    isSubjectLoading,
    isSaveLoading: isUpdateLoading || isAddLoading || isDuplicateCheckLoading,
    areSubjectsLocked,
  };
};

const statusToNumber = (status: string) => {
  if (status === 'Inactive') return 1;
  if (status === 'Archived') return 2;
  return 0;
};
