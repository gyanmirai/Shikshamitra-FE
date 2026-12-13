import type { SetupDraft, SetupAction, InitialSetup } from 'src/redux/initial-setup/types';

import { useRef, useState, useCallback } from 'react';
import { useSaveInitialSetupMutation } from 'src/redux/initial-setup/initial-setup-api';

import { setupError, isSetupConflict } from '../services/setup-error';

export function useSetupPersistence(initial: InitialSetup) {
  const [progress, setProgress] = useState(initial);
  const latest = useRef(initial);
  const savedDraft = useRef(JSON.stringify(initial.draft));
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const locked = useRef(false);
  const [blocking, setBlocking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [mutate] = useSaveInitialSetupMutation();

  const adopt = useCallback((response: InitialSetup) => {
    latest.current = response;
    savedDraft.current = JSON.stringify(response.draft);
    setProgress(response);
    setError('');
    setConflict(false);
  }, []);

  // Stable identity is required by the autosave effect; all queued writes use the latest server stamp.
  const write = useCallback(
    async (action: SetupAction, input: Record<string, unknown>) => {
      const operation = queue.current.then(async () => {
        setSaving(true);
        try {
          const response = await mutate({
            action,
            input: { ...input, concurrencyStamp: latest.current.concurrencyStamp },
          }).unwrap();
          adopt(response);
          return response;
        } catch (failure) {
          if (action !== 'users' || isSetupConflict(failure)) {
            setError(setupError(failure));
            setConflict(isSetupConflict(failure));
          }
          throw failure;
        } finally {
          setSaving(false);
        }
      });
      queue.current = operation.catch(() => undefined);
      return operation;
    },
    [adopt, mutate]
  );

  // Autosave observes a stable function, while refs keep step/concurrency state current.
  const autosave = useCallback(
    async (draft: SetupDraft, step: number) => {
      if (
        locked.current ||
        latest.current.currentStep !== step ||
        latest.current.isCompleted ||
        JSON.stringify(draft) === savedDraft.current
      )
        return;
      await write('draft', { draft, currentStep: step });
    },
    [write]
  );

  async function runBlocking(operation: () => Promise<InitialSetup>) {
    if (locked.current) return undefined;
    locked.current = true;
    setBlocking(true);
    try {
      return await operation();
    } finally {
      locked.current = false;
      setBlocking(false);
    }
  }

  function command(action: SetupAction, input: Record<string, unknown>, draft: SetupDraft) {
    return runBlocking(async () => {
      // A committed staff request can be replayed with its old stamp; a redundant draft write cannot.
      if (action === 'users') await queue.current;
      if (
        action !== 'draft' &&
        (action !== 'users' || JSON.stringify(draft) !== savedDraft.current)
      )
        await write('draft', { draft, currentStep: latest.current.currentStep });
      return write(action, input);
    });
  }

  function reload(read: () => Promise<InitialSetup>) {
    return runBlocking(async () => {
      await queue.current;
      const response = await read();
      adopt(response);
      return response;
    });
  }

  return { progress, blocking, saving, error, conflict, savedDraft, autosave, command, reload };
}
