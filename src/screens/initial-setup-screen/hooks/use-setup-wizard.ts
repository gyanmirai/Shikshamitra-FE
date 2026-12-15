import type { InitialSetup } from 'src/redux/initial-setup/types';

import { useState } from 'react';
import { useFormik } from 'formik';

import { useSetupExit } from './use-setup-exit';
import { useSetupAutosave } from './use-setup-autosave';
import { useSetupPersistence } from './use-setup-persistence';
import { setupSchema, setupStepRequest } from '../services/setup-model';

type InterruptedAction = { type: 'advance' } | { type: 'navigate'; target: number } | { type: 'exit' };

export function useSetupWizard(initial: InitialSetup, onReload: () => Promise<InitialSetup>) {
  const persistence = useSetupPersistence(initial);
  const { progress, blocking, saving, error, conflict, command } = persistence;
  const [interruptedAction, setInterruptedAction] = useState<InterruptedAction>();
  const [reloadFailed, setReloadFailed] = useState(false);
  const step = progress.currentStep;
  const form = useFormik({
    initialValues: initial.draft,
    validationSchema: setupSchema(step),
    validateOnChange: false,
    onSubmit: async (draft) => {
      const request = setupStepRequest(step, draft);
      try {
        const result = await command(request.action, request.input, draft);
        if (result) {
          setInterruptedAction(undefined);
          form.resetForm({ values: result.draft });
        }
      } catch {
        setInterruptedAction({ type: 'advance' });
      }
    },
  });
  useSetupAutosave(
    form.values,
    step,
    blocking || conflict || Boolean(error) || progress.isCompleted,
    persistence.savedDraft,
    persistence.autosave
  );
  async function navigate(target: number) {
    try {
      const result = await command(
        'draft',
        { currentStep: target, draft: form.values },
        form.values
      );
      if (result) {
        setInterruptedAction(undefined);
        form.resetForm({ values: result.draft });
      }
    } catch {
      setInterruptedAction({ type: 'navigate', target });
    }
  }
  async function reload() {
    if (blocking) return;
    if (
      JSON.stringify(form.values) !== persistence.savedDraft.current &&
      !window.confirm('Reload saved setup? Your unsaved entries will be replaced.')
    )
      return;
    setReloadFailed(false);
    try {
      const response = await persistence.reload(onReload);
      if (response) {
        setInterruptedAction(undefined);
        form.resetForm({ values: response.draft });
      }
    } catch {
      setReloadFailed(true);
    }
  }
  const exit = useSetupExit(async () => {
    try {
      return Boolean(await command('draft', { currentStep: step, draft: form.values }, form.values));
    } catch (failure) {
      setInterruptedAction({ type: 'exit' });
      throw failure;
    }
  });
  async function next() {
    await form.submitForm();
    document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }
  async function createUser(input: Record<string, unknown>) {
    const result = await command('users', input, form.values);
    if (result) form.resetForm({ values: result.draft });
  }
  function retry() {
    if (interruptedAction?.type === 'advance') return next();
    if (interruptedAction?.type === 'exit') return exit();
    return navigate(interruptedAction?.target ?? step);
  }
  return {
    progress,
    blocking,
    saving,
    error,
    conflict,
    createUser,
    form,
    step,
    navigate,
    reload,
    reloadFailed,
    retry,
    exit,
    next,
    savedDraft: persistence.savedDraft,
  };
}
