import type {
  FinanceDashboardScope,
  FinanceDashboardAcademicClass,
  FinanceDashboardAcademicDivision,
} from 'src/redux/finance/financeDashboardApi';

import { Box } from '@mui/material';
import CustomSelect from 'src/components/custom-select';

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const sortOptions = (options: { value: string; label: string }[]) =>
  options.sort((a, b) => collator.compare(a.label, b.label));

export default function FinanceDashboardScopeFields({
  classes,
  divisions,
  scope,
  setScope,
}: {
  classes: FinanceDashboardAcademicClass[];
  divisions: FinanceDashboardAcademicDivision[];
  scope: FinanceDashboardScope;
  setScope: (scope: FinanceDashboardScope) => void;
}) {
  const boards = new Map<string, string>();
  const mediums = new Map<string, { label: string; boardId: string }>();
  const mediumClasses = classes.filter((row) => !scope.boardId || row.boardId === scope.boardId);
  const classOptions = mediumClasses.filter(
    (row) => !scope.mediumId || row.mediumId === scope.mediumId
  );
  const divisionOptions = divisions.filter((row) => row.classId === scope.classId);

  classes.forEach(({ boardId, mediumId, boardName, mediumName, boardMedium }) => {
    // Older overview responses provide the names as one label.
    const [legacyBoard, legacyMedium] = boardMedium.split(' / ', 2);
    boards.set(boardId, boardName ?? legacyBoard);
    if (!scope.boardId || boardId === scope.boardId) {
      mediums.set(mediumId, { label: mediumName ?? legacyMedium ?? boardMedium, boardId });
    }
  });

  const mediumLabelCounts = new Map<string, number>();
  mediums.forEach(({ label }) =>
    mediumLabelCounts.set(label, (mediumLabelCounts.get(label) ?? 0) + 1)
  );

  return (
    <Box
      role="group"
      aria-label="Academic filters"
      sx={{
        display: 'grid',
        gap: 1,
        flex: '1 1 664px',
        minWidth: 0,
        maxWidth: 744,
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))',
      }}
    >
      <CustomSelect
        name="board"
        label="Board"
        value={scope.boardId || 'all'}
        onChange={(value) => setScope(value === 'all' ? {} : { boardId: String(value) })}
        options={[
          { value: 'all', label: 'All boards' },
          ...sortOptions([...boards].map(([value, label]) => ({ value, label }))),
        ]}
        disabled={!boards.size}
        size="small"
        fullWidth
      />
      <CustomSelect
        name="medium"
        label="Medium"
        value={scope.mediumId || 'all'}
        onChange={(value) =>
          setScope({
            boardId: scope.boardId,
            ...(value === 'all' ? {} : { mediumId: String(value) }),
          })
        }
        options={[
          { value: 'all', label: 'All mediums' },
          ...sortOptions(
            [...mediums].map(([value, { label, boardId }]) => ({
              value,
              label:
                (mediumLabelCounts.get(label) ?? 0) > 1
                  ? `${label} (${boards.get(boardId)})`
                  : label,
            }))
          ),
        ]}
        disabled={!mediums.size}
        size="small"
        fullWidth
      />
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
              label: scope.mediumId ? className : `${className} (${boardMedium})`,
            }))
          ),
        ]}
        disabled={!classOptions.length}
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
      />
    </Box>
  );
}
