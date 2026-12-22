import { useMemo, useCallback } from 'react';
import CustomizableTable from 'src/components/customizabaleTable';

import { buildChapterTableRows } from './chapterTableRows';
import { getChapterTableActions } from './chapterTableActions';
import { getChapterTableColumns } from './chapterTableColumns';

import type { IChapter, IChapterTableProps } from '../type';

const ChapterTable = ({
  addChapterDialog,
  isLoading,
  onDelete,
  setEditData,
  data,
  actions,
  handleEyeClick,
  onViewDocuments,
  subjectId,
  standardId,
  canAdd = true,
  canView = true,
  canDelete = true,
}: IChapterTableProps) => {
  /**
   * Memoization Justification:
   * - Chapter row preparation formats dates and derives progress for every table record.
   * - Recomputing only when API data changes avoids repeating that work during local UI updates.
   */
  const tableData = useMemo(() => buildChapterTableRows(data || []), [data]);

  /**
   * Memoization Justification:
   * - The callback is consumed by the memoized column configuration below.
   * - A stable reference prevents the table from receiving a new actions renderer every render.
   */
  const getRowActions = useCallback(
    (chapter: IChapter) =>
      getChapterTableActions(chapter, {
        canAdd,
        canView,
        canDelete,
        onViewDocuments: (row) => onViewDocuments(data.find((item) => item.id === row.id) || row),
        onEdit: (row) => {
          setEditData(data.find((item) => item.id === row.id) || row);
          addChapterDialog.onTrue();
        },
        onDelete,
      }),
    [
      addChapterDialog,
      canAdd,
      canDelete,
      canView,
      data,
      onDelete,
      onViewDocuments,
      setEditData,
    ]
  );

  /**
   * Memoization Justification:
   * - CustomizableTable relies on stable column definitions for persisted visibility and sorting.
   * - Rebuilding columns only when action behavior changes avoids unnecessary table work.
   */
  const columns = useMemo(() => getChapterTableColumns(getRowActions), [getRowActions]);
  return (
    <CustomizableTable
      tableTitle="Syllabus Chapters"
      tableId="chapterTable"
      isLoading={isLoading}
      noDataText={
        subjectId ? 'No chapters found for this subject.' : 'Select a subject to view chapters.'
      }
      columns={columns}
      data={tableData}
    />
  );
};

export default ChapterTable;
