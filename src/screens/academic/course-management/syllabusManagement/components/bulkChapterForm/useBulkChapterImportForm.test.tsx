import dayjs from 'dayjs';
import { it, vi, expect, describe } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { useBulkChapterImportForm } from './useBulkChapterImportForm';

const { addChapter } = vi.hoisted(() => ({ addChapter: vi.fn() }));

vi.mock('react-redux', () => ({ useSelector: () => ({ currentYear: undefined }) }));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: () => [addChapter, { isLoading: false }],
}));
vi.mock('src/redux/academicAPI/CurriculumManagementApi/Subject-AssignmentApi.ts/Chapter-management-api', () => ({
  useAddChapterMutation: vi.fn(),
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));

describe('bulk chapter audience', () => {
  it('creates imported chapters as drafts with the All audience', async () => {
    addChapter.mockReturnValue({ unwrap: async () => ({}) });
    const onClose = vi.fn();
    const { result } = renderHook(() =>
      useBulkChapterImportForm({ classId: 'class-1', subjectId: 'subject-1', onClose })
    );

    await act(async () => {
      result.current.handleImport([
        {
          chapterNo: 1,
          chapterName: 'Fractions',
          description: '',
          startDate: dayjs().add(1, 'day'),
          endDate: dayjs().add(2, 'day'),
        },
      ]);
    });
    await act(async () => {
      await result.current.formik.submitForm();
    });

    expect(addChapter).toHaveBeenCalledWith({
      standardId: 'class-1',
      subjectId: 'subject-1',
      body: [expect.objectContaining({ publishStatus: 'Draft', visibility: 'All' })],
    });
    expect(onClose).toHaveBeenCalledOnce();
  });
});
