import type { FormikProps } from 'formik';

import { useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import {
  takeSessionDraft,
  retainSessionDraft,
  SESSION_EXPIRY_EVENT,
} from 'src/redux/session-draft-recovery';

import type { IChapterFormValues } from './type';

export function useChapterSessionDraft(
  formik: FormikProps<IChapterFormValues>,
  draftOwner?: string,
  draftKey?: string,
  chapterVersion?: string,
  onRecovered?: (values: IChapterFormValues) => void
) {
  const { dirty, values, setValues } = formik;

  useEffect(() => {
    if (!draftOwner || !draftKey) return;
    const recovered = takeSessionDraft<{ values: IChapterFormValues; chapterVersion?: string }>(
      draftOwner,
      draftKey
    );
    if (recovered) {
      setValues(recovered.values);
      onRecovered?.(recovered.values);
      shikshaMitraToast.info({
        message: recovered.chapterVersion === chapterVersion
          ? 'Your unsaved chapter changes have been restored.'
          : 'Your unsaved chapter changes have been restored. The saved chapter has changed. Review your changes before submitting.',
      });
    }
  }, [chapterVersion, draftKey, draftOwner, onRecovered, setValues]);

  useEffect(() => {
    if (!draftOwner || !draftKey || !dirty) return undefined;
    const retainDraft = (event: Event) => {
      retainSessionDraft(draftOwner, draftKey, { values, chapterVersion });
      event.preventDefault();
    };
    window.addEventListener(SESSION_EXPIRY_EVENT, retainDraft);
    return () => window.removeEventListener(SESSION_EXPIRY_EVENT, retainDraft);
  }, [chapterVersion, dirty, draftKey, draftOwner, values]);
}
