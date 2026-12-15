import { useDispatch } from 'react-redux';
import { useConfirmDialog } from 'src/hooks/use-confirm-dialog';
import { useAcademicContextGuard } from 'src/hooks/use-academic-context-guard';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';

export function useCommunicationYearGuard(dirty: boolean, busy: boolean) {
  const dispatch = useDispatch();
  const [confirm, confirmationDialog] = useConfirmDialog();

  useAcademicContextGuard(
    true,
    dirty,
    busy,
    async (proceed) => {
      const confirmed = await confirm({
        title: 'Discard unsaved changes?',
        message: 'Changing the academic year will discard your unsaved changes.',
        confirmText: 'Discard and change year',
        icon: 'warning',
      });
      if (confirmed) proceed();
    },
    () => dispatch(setIsChanges(false))
  );

  return confirmationDialog;
}
