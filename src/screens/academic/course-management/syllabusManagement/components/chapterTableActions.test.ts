import { vi, it, expect, describe } from 'vitest';

import { getChapterTableActions } from './chapterTableActions';

import type { IChapter } from '../type';

const chapter = {
  id: 'chapter-1',
  chapterName: 'Fractions',
} as IChapter;

describe('getChapterTableActions', () => {
  it('shows only the chapter actions the caller is permitted to use', () => {
    const actions = getChapterTableActions(chapter, {
      canAdd: false,
      canView: true,
      canDelete: false,
      onViewDocuments: vi.fn(),
      onEdit: vi.fn(),
      onDelete: vi.fn(),
    });

    expect(actions.map((action) => action.id)).toEqual(['view-documents']);
  });

  it('returns documents, edit, and delete in row action order', () => {
    const onDelete = vi.fn();
    const actions = getChapterTableActions(chapter, {
      canAdd: true,
      canView: true,
      canDelete: true,
      onViewDocuments: vi.fn(),
      onEdit: vi.fn(),
      onDelete,
    });

    expect(actions.map((action) => action.id)).toEqual(['view-documents', 'edit', 'delete']);
    expect(actions[0].icon).toBe('solar:document-text-linear');
    expect(actions[2]).toMatchObject({ label: 'Delete', ariaLabel: 'Delete Fractions' });
    actions[2].onClick?.();
    expect(onDelete).toHaveBeenCalledWith(chapter);
  });
});
