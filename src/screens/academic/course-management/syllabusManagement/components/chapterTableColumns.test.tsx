import { it, expect, describe } from 'vitest';

import { buildChapterTableRows } from './chapterTableRows';
import { getChapterTableColumns } from './chapterTableColumns';

import type { IChapter } from '../type';

describe('syllabus chapter table columns', () => {
  it('keeps the table focused on the requested chapter information', () => {
    const columnIds = getChapterTableColumns(() => []).map((column) => column.id);

    expect(columnIds).toEqual([
      'chapterName',
      'chapterStartTime',
      'chapterEndTime',
      'plannedLoad',
      'lessonPlanStatus',
      'homeworkStatus',
      'description',
      'progressPercentage',
      'publishStatus',
      'actions',
    ]);
    expect(columnIds).not.toEqual(
      expect.arrayContaining(['unitTerm', 'outcomes', 'resources', 'questionCount'])
    );
  });

  it('pins publication status next to Actions with the existing publication filters and labels', () => {
    const columns = getChapterTableColumns(() => []);
    expect(
      columns.filter((column) => column.stickyPosition === 'right').map((column) => column.id)
    ).toEqual(['progressPercentage', 'publishStatus', 'actions']);
    const status = columns.find((column) => column.id === 'publishStatus');
    const states = [
      ['Draft', 'warning'],
      ['In Review', 'info'],
      ['Published', 'success'],
      ['Archived', 'default'],
    ];
    expect(status).toMatchObject({
      label: 'Chapter Status',
      align: 'center',
      sticky: true,
      stickyPosition: 'right',
      filterType: 'enum',
      enumOptions: states.map(([label]) => ({ label, value: label })),
    });
    states.forEach(([label, color]) => {
      expect(status?.render?.(label, {})).toMatchObject({ props: { color, children: label } });
    });
  });

  it('uses the saved publication status independently of chapter progress', () => {
    const chapters = [
      { publishStatus: 'published', progressPercentage: 0 },
      { publishStatus: 'Draft', progressPercentage: 100 },
      { progressPercentage: 0 },
    ] as IChapter[];
    expect(buildChapterTableRows(chapters)).toMatchObject([
      { publishStatus: 'Published', progressPercentage: 0 },
      { publishStatus: 'Draft', progressPercentage: 100 },
      { publishStatus: 'Draft', progressPercentage: 0 },
    ]);
  });
});
