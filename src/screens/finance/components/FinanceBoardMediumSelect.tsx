import type { FinanceDashboardClass } from 'src/redux/finance/financeDashboardApi';

import CustomSelect from 'src/components/custom-select';

type Placement = Pick<FinanceDashboardClass, 'boardId' | 'mediumId' | 'boardMedium'>;
type SelectOption = { value: string; label: string };

const optionOrder = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const allOption = { value: 'all', label: 'All boards and mediums' };

export function financeBoardMediumKey({
  boardId,
  mediumId,
}: Partial<Pick<Placement, 'boardId' | 'mediumId'>>) {
  return `${boardId ?? ''}:${mediumId ?? ''}`;
}

export function financeBoardMediumOptions(classes: Placement[]) {
  const options = new Map<string, SelectOption & { boardId: string; mediumId: string }>();
  classes.forEach(({ boardId, mediumId, boardMedium }) => {
    if (!boardId || !mediumId || !boardMedium) return;
    const value = financeBoardMediumKey({ boardId, mediumId });
    options.set(value, { value, label: boardMedium, boardId, mediumId });
  });
  return [...options.values()].sort((a, b) => optionOrder.compare(a.label, b.label));
}

export default function FinanceBoardMediumSelect({
  options,
  value,
  onChange,
}: {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <CustomSelect
      name="boardMedium"
      label="Board and medium"
      value={value}
      onChange={(selection) => onChange(String(selection))}
      options={[allOption, ...options]}
      disabled={options.length === 0}
      size="small"
      fullWidth
    />
  );
}
