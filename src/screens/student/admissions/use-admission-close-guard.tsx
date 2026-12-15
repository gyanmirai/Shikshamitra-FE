'use client';

import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { useStudentSetupFormState } from 'src/screens/student/setup/embedding';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';

type Options = {
  push?: (href: string) => void;
  description?: string;
  discardLabel?: string;
};

export function useAdmissionCloseGuard(
  dirty: boolean,
  busy: boolean,
  enabled = true,
  { push, description, discardLabel }: Options = {}
) {
  useStudentSetupFormState({ dirty: enabled && dirty, busy: enabled && busy });
  return useUnsavedNavigation(enabled && dirty, {
    blockNavigation: enabled && busy,
    guardContextChanges: enabled,
    push,
    renderConfirmation: (keepEditing, discard) =>
      renderUnsavedConfirmation(keepEditing, discard, { busy, description, discardLabel }),
  });
}
