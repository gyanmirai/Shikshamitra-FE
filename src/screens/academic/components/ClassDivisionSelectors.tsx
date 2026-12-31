import type { Division, Standards } from 'src/types/school';

import CustomSelect from 'src/components/custom-select';

type Props = {
  classes: Standards[];
  divisions: Division[];
  classId: string;
  divisionId: string;
  onClass: (id: string) => void;
  onDivision: (id: string) => void;
  maxWidth: number;
};

export function ClassDivisionSelectors({
  classes,
  divisions,
  classId,
  divisionId,
  onClass,
  onDivision,
  maxWidth,
}: Props) {
  const control = { sx: { width: '100%', maxWidth } };
  return (
    <>
      <CustomSelect
        label="Class"
        options={classes}
        labelKey="name"
        valueKey="id"
        onChange={(value) => onClass(value as string)}
        value={classId}
        formControlProps={control}
      />
      <CustomSelect
        label="Division"
        options={divisions}
        labelKey="name"
        valueKey="id"
        onChange={(value) => onDivision(value as string)}
        value={divisionId}
        disabled={!classId}
        formControlProps={control}
      />
    </>
  );
}
