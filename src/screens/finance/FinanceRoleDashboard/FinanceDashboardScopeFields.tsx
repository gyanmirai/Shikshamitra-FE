import type {
  FinanceDashboardScope,
  FinanceDashboardAcademicClass,
  FinanceDashboardAcademicDivision,
} from 'src/redux/finance/financeDashboardApi';

import { Box } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import FinanceBoardMediumSelect, {
  financeBoardMediumKey,
  financeBoardMediumOptions,
} from 'src/screens/finance/components/FinanceBoardMediumSelect';

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const sortOptions = (options: { value: string; label: string }[]) =>
  options.sort((a, b) => collator.compare(a.label, b.label));

export default function FinanceDashboardScopeFields({
  classes,
  divisions,
  scope,
  setScope,
  separateBoardMedium = false,
}: {
  classes: FinanceDashboardAcademicClass[];
  divisions: FinanceDashboardAcademicDivision[];
  scope: FinanceDashboardScope;
  setScope: (scope: FinanceDashboardScope) => void;
  separateBoardMedium?: boolean;
}) {
  const { boardId, mediumId } = scope;
  const placements = financeBoardMediumOptions(classes);
  const classOptions = classes.filter(
    (row) => (!boardId || row.boardId === boardId) && (!mediumId || row.mediumId === mediumId)
  );
  const divisionOptions = divisions.filter((row) => row.classId === scope.classId);
  const boardOptions = sortOptions(
    Array.from(
      new Map(
        classes.map((row) => [
          row.boardId,
          {
            value: row.boardId,
            label: row.boardName ?? row.boardMedium.split(' / ')[0],
          },
        ])
      ).values()
    )
  );
  const mediumOptions = sortOptions(
    Array.from(
      new Map(
        classes
          .filter((row) => row.boardId === boardId)
          .map((row) => [
            row.mediumId,
            {
              value: row.mediumId,
              label: row.mediumName ?? row.boardMedium.split(' / ')[1] ?? row.boardMedium,
            },
          ])
      ).values()
    )
  );

  const placementKey = financeBoardMediumKey(scope);
  // Older links can specify just a board or a medium. Keep that scope until the user changes it.
  const sample = classOptions[0];
  const partialOption =
    sample && Boolean(boardId) !== Boolean(mediumId)
      ? {
          value: placementKey,
          label: boardId
            ? `${sample.boardName ?? sample.boardMedium.split(' / ')[0]} / All mediums`
            : `All boards / ${sample.mediumName ?? sample.boardMedium.split(' / ')[1] ?? sample.boardMedium}`,
        }
      : undefined;
  const activePlacement =
    partialOption || placements.some(({ value }) => value === placementKey) ? placementKey : 'all';

  return (
    <Box
      role="group"
      aria-label="Academic filters"
      sx={{
        display: 'grid',
        gap: 1,
        flex: '1 1 500px',
        minWidth: 0,
        maxWidth: separateBoardMedium ? 'none' : 744,
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))',
      }}
    >
      {separateBoardMedium ? (
        <>
          <CustomSelect
            name="board"
            label="Board"
            value={boardId || 'all'}
            options={[{ value: 'all', label: 'All boards' }, ...boardOptions]}
            onChange={(value) => setScope(value === 'all' ? {} : { boardId: String(value) })}
            disabled={!boardOptions.length}
            size="small"
            fullWidth
            isSearch
          />
          <CustomSelect
            name="medium"
            label="Medium"
            value={mediumId || 'all'}
            options={[{ value: 'all', label: 'All mediums' }, ...mediumOptions]}
            onChange={(value) =>
              setScope({ boardId, mediumId: value === 'all' ? undefined : String(value) })
            }
            disabled={!boardId || !mediumOptions.length}
            size="small"
            fullWidth
            isSearch
          />
        </>
      ) : (
        <FinanceBoardMediumSelect
          options={partialOption ? [partialOption, ...placements] : placements}
          value={activePlacement}
          onChange={(value) => {
            if (value === activePlacement) return;
            const placement = placements.find((option) => option.value === value);
            setScope(placement ? { boardId: placement.boardId, mediumId: placement.mediumId } : {});
          }}
        />
      )}
      <CustomSelect
        name="class"
        label="Class"
        value={scope.classId || 'all'}
        onChange={(value) =>
          setScope({
            ...scope,
            classId: value === 'all' ? undefined : String(value),
            divisionId: undefined,
          })
        }
        options={[
          { value: 'all', label: 'All classes' },
          ...sortOptions(
            classOptions.map(({ classId, className, boardMedium }) => ({
              value: classId,
              label: boardId && mediumId ? className : `${className} (${boardMedium})`,
            }))
          ),
        ]}
        disabled={!classOptions.length || (separateBoardMedium && !mediumId)}
        size="small"
        fullWidth
        isSearch
        searchPlaceholder="Find a class"
      />
      <CustomSelect
        name="division"
        label="Division"
        value={scope.divisionId || 'all'}
        onChange={(value) =>
          setScope({ ...scope, divisionId: value === 'all' ? undefined : String(value) })
        }
        options={[
          { value: 'all', label: 'All divisions' },
          ...divisionOptions.map(({ divisionId, name }) => ({ value: divisionId, label: name })),
        ]}
        disabled={!divisionOptions.length}
        size="small"
        fullWidth
        isSearch
      />
    </Box>
  );
}
