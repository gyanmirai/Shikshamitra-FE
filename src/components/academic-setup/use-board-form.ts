import { useFormik } from 'formik';
import { BoardEnum } from 'src/enums/board';
import { useBoolean } from 'src/hooks/use-boolean';
import { parseDateOnly } from 'src/utils/date-only';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { normalizeEducationBoardDate, serializeEducationBoardDate } from 'src/utils/education-board-date';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useAddBoardMutation, useUpdateBoardMutation } from 'src/redux/board/boardApi';

import { getBoardValidationSchema } from './board-form-model';
import { parseAcademicYearDateForPicker } from './academic-year-date-utils';

import type { BoardFormProps, BoardFormValues } from './board-form-model';

export const useBoardForm = (props: BoardFormProps, onBoardInUse: () => void) => {
  const confirm = useBoolean();
  const [addBoard, { isLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddBoardMutation,
    popupConfig: { success: true, successMessage: 'Board added successfully' },
  });
  const [updateBoard, { isLoading: isUpdateLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateBoardMutation,
    popupConfig: { success: true, successMessage: 'Board updated successfully' },
  });
  const { editData, academicYear, academicYearId, handleClose } = props;
  const yearStart = academicYear?.startDate
    ? parseAcademicYearDateForPicker(academicYear.startDate)
    : null;
  const yearEnd = academicYear?.endDate
    ? parseAcademicYearDateForPicker(academicYear.endDate)
    : null;
  const formik = useFormik<BoardFormValues>({
    initialValues: {
      board: editData?.type?.toString() ?? '',
      customName: editData?.customName ?? '',
      startDate: parseDateOnly(normalizeEducationBoardDate(editData?.startDate)),
      endDate: parseDateOnly(normalizeEducationBoardDate(editData?.endDate)),
    },
    validationSchema: getBoardValidationSchema(props, yearStart, yearEnd),
    onSubmit: () => confirm.onTrue(),
  });
  const onSubmit = async () => {
    const body = {
      type: Number(formik.values.board),
      academicYearId,
      customName:
        Number(formik.values.board) === BoardEnum.Custom
          ? formik.values.customName.trim()
          : undefined,
      startDate: serializeEducationBoardDate(formik.values.startDate),
      endDate: serializeEducationBoardDate(formik.values.endDate),
    };
    try {
      if (editData) await updateBoard({ id: editData.id, body }).unwrap();
      else await addBoard(body).unwrap();
      handleClose();
    } catch (error) {
      confirm.onFalse();
      if (
        parseApiProblemDetail(error).errorCode === 'ShikshaMitra.TenantSettings:EducationBoardInUse'
      ) {
        onBoardInUse();
      }
    }
  };
  return { formik, confirm, yearStart, yearEnd, onSubmit, saving: isLoading || isUpdateLoading };
};
