import type { RootState } from 'src/redux/store';
import type { IQuizData } from 'src/screens/examination/quiz/type';

import { useState } from 'react';
import { Box, Button } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { useSelector, useDispatch } from 'react-redux';
import CustomDialog from 'src/components/customDialog';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { useConfirmWithUndo } from 'src/hooks/useConfirmWithUndo';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import {
  quizManagementApi,
  useGetQuizzesQuery,
  useDeleteQuizMutation,
} from 'src/redux/academicAPI/ExaminationApi/quizManagementApi/quizManagementApi';

import QuizPortal from '../quizPortal';
import QuizTable from './components/activeQuizTable';
import AddNewQuiz from './components/quizFormComponent';
import { useExaminationDiscardGuard } from '../../use-examination-discard-guard';

const ActiveQuiz = () => {
  const { currentMedium } = useSelector((state: RootState) => state.globalState);

  // Fetch quizzes
  const { data: quizzes } = useGetQuizzesQuery(
    { academicMediumId: currentMedium?.id },
    { skip: !currentMedium?.id }
  );

  const [deleteQuiz] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteQuizMutation,
  });

  // Dialog state for adding new quiz
  const addQuizDialog = useBoolean();
  const deleteQuizDialog = useBoolean();
  const [selectedQuizData, setSelectedQuizData] = useState<IQuizData | null>(null);
  const [editData, setEditData] = useState<IQuizData | null>(null);

  const { isChanges } = useSelector((state: RootState) => state.confirmPopup);
  const dispatch = useDispatch();
  const { confirmWithUndo } = useConfirmWithUndo();

  // State to control quiz portal visibility
  const [open, setOpen] = useState(false);


  const handleAttemptClick = (row: IQuizData) => {
    setOpen(true);
  };

  const handleEdit = (row: IQuizData) => {
    setEditData(row);
    addQuizDialog.onTrue();
  };

  const handleDeleteClick = (row: IQuizData) => {
    setSelectedQuizData(row);
    deleteQuizDialog.onTrue();
  };

  const closeForm = () => {
    addQuizDialog.onFalse();
    setEditData(null);
    setOpen(false);
    dispatch(setIsChanges(false));
  };
  const formClose = useExaminationDiscardGuard(
    addQuizDialog.value && isChanges,
    'Your unsaved changes to this quiz will be lost.'
  );
  const handleClose = (_event?: unknown, submitted?: boolean) => {
    if (submitted) closeForm();
    else formClose.requestNavigation(closeForm);
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
        {addQuizDialog.value ? (
          <Button
            startIcon={<Iconify icon="mdi:arrow-back" />}
            variant="contained"
            size="small"
            onClick={() => {
              handleClose(null, false);
            }}
          >
            Back
          </Button>
        ) : (
          <Button
            startIcon={<Iconify icon="mdi:plus" />}
            variant="contained"
            size="small"
            onClick={() => {
              addQuizDialog.onTrue();
            }}
          >
            Quiz
          </Button>
        )}
      </Box>

      {open ? (
        <QuizPortal handleClose={() => handleClose(null, false)} />
      ) : (
        <QuizTable
          addQuizDialog={addQuizDialog}
          onDelete={handleDeleteClick}
          onEdit={handleEdit}
          data={quizzes || []}
          onAttemptClick={handleAttemptClick}
          setOpenDialog={(val: boolean) => (val ? addQuizDialog.onTrue() : addQuizDialog.onFalse())}
        />
      )}

      <CustomDialog
        maxWidth="lg"
        open={addQuizDialog.value}
        handleClose={() => handleClose(null, false)}
        title={editData ? 'Edit Quiz' : 'Add Quiz'}
        titleInfo="Set up the quiz and manage its questions."
        hasForm={false}
        guardUnsavedChanges={false}
      >
        <AddNewQuiz dialog={addQuizDialog} onClose={handleClose} editData={editData} />
      </CustomDialog>

      {formClose.confirmation}

      <ConfirmDialog
        open={deleteQuizDialog.value}
        onClose={() => {
          deleteQuizDialog.onFalse();
        }}
        title="Delete Quiz?"
        icon="error"
        content="This removes the selected quiz from the quiz list."
        action={
          <Button
            startIcon={<Iconify icon={GlobalIcons.delete} />}
            variant="contained"
            color="error"
            onClick={async () => {
              if (!selectedQuizData) return;
              confirmWithUndo({
                item: selectedQuizData,
                onOptimisticRemove: (dispatchFn, setDeleteIndex) =>
                  dispatchFn(
                    quizManagementApi.util.updateQueryData(
                      'getQuizzes',
                      { academicMediumId: currentMedium?.id },
                      (draft: { data: IQuizData[] }) => {
                        const index = draft.data.findIndex(
                          (item) => item.id === selectedQuizData.id
                        );
                        setDeleteIndex(index);
                        if (index !== -1) draft.data.splice(index, 1);
                      }
                    )
                  ),
                onUndoRestore: (dispatchFn, index) =>
                  dispatchFn(
                    quizManagementApi.util.updateQueryData(
                      'getQuizzes',
                      { academicMediumId: currentMedium?.id },
                      (draft: { data: IQuizData[] }) => {
                        if (!draft) return;
                        draft.data.splice(index, 0, selectedQuizData);
                      }
                    )
                  ),
                onCommit: async () => {
                  if (selectedQuizData?.id) {
                    await deleteQuiz(selectedQuizData.id).unwrap();
                  }
                },
              });
              deleteQuizDialog.onFalse();
              setSelectedQuizData(null);
            }}
          >
            Delete
          </Button>
        }
      />
    </Box>
  );
};

export default ActiveQuiz;
