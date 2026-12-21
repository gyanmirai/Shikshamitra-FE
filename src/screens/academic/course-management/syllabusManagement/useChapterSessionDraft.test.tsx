import { useFormik } from 'formik';
import { it, vi, expect, describe, afterEach } from 'vitest';
import { act, waitFor, renderHook } from '@testing-library/react';
import { SESSION_EXPIRY_EVENT, discardSessionDraftForOtherOwner } from 'src/redux/session-draft-recovery';

import { getChapterInitialValues } from './initialValues';
import { useChapterSessionDraft } from './useChapterSessionDraft';

import type { IChapterFormValues } from './type';

vi.mock('src/components/toast', () => ({ shikshaMitraToast: { info: vi.fn() } }));

const owner = 'school:staff';
const chapterKey = 'year:class:subject:chapter';

function openChapter() {
  return renderHook(() => {
    const formik = useFormik<IChapterFormValues>({
      initialValues: getChapterInitialValues(),
      onSubmit: vi.fn(),
    });
    useChapterSessionDraft(formik, owner, chapterKey);
    return formik;
  });
}

describe('chapter edit recovery after session expiry', () => {
  afterEach(() => discardSessionDraftForOtherOwner('test-cleanup'));

  it('restores unsaved publication status and attachment files following a form remount', async () => {
    const file = new File(['chapter content'], 'attachment.pdf');
    const form = openChapter();
    await act(async () => {
      await form.result.current.setValues({
        ...form.result.current.values,
        publishStatus: 'Published',
        documents: [file],
      });
    });

    const expiry = new Event(SESSION_EXPIRY_EVENT, { cancelable: true });
    expect(window.dispatchEvent(expiry)).toBe(false);
    form.unmount();

    const recovered = openChapter();
    await waitFor(() => {
      expect(recovered.result.current.values.publishStatus).toBe('Published');
      expect(recovered.result.current.values.documents?.[0]).toBe(file);
      expect(recovered.result.current.dirty).toBe(true);
    });
    recovered.unmount();
  });
});
