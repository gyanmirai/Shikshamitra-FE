import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';

export function useExaminationDiscardGuard(isDirty: boolean, description: string, busy = false) {
  return useUnsavedNavigation(isDirty, {
    blockNavigation: busy,
    renderConfirmation: (keepEditing, discard) =>
      renderUnsavedConfirmation(keepEditing, discard, { description, busy }),
  });
}
