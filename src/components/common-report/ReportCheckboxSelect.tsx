import CustomSelect from 'src/components/custom-select';

const allReportFilterValue = '__all__';

export default function ReportCheckboxSelect({
  name,
  label,
  options,
  selected,
  onChange,
  disabled,
  error,
  helperText,
  isLoading,
}: {
  name: string;
  label: string;
  options: { value: string; label: string }[];
  selected: string[];
  onChange: (values: string[]) => void;
  disabled?: boolean;
  error?: boolean;
  helperText?: string;
  isLoading?: boolean;
}) {
  const choices = new Map(options.map((option) => [option.value, option.label]));
  selected.forEach((value) => {
    if (!choices.has(value)) choices.set(value, 'Unavailable selection');
  });
  return (
    <CustomSelect
      fullWidth
      size="small"
      multiple
      name={name}
      label={label}
      value={selected.length ? selected : [allReportFilterValue]}
      options={[
        { value: allReportFilterValue, label: 'All' },
        ...Array.from(choices, ([value, text]) => ({ value, label: text })),
      ]}
      disabled={disabled}
      error={error}
      helperText={helperText}
      isLoading={isLoading}
      onChange={(next) => {
        const values = [...next].map(String);
        onChange(
          values.includes(allReportFilterValue) && selected.length
            ? []
            : values.filter((value) => value !== allReportFilterValue)
        );
      }}
      renderValue={(current) =>
        current.length > 1
          ? `${current.length} Selected`
          : current[0] === allReportFilterValue
            ? 'All'
            : choices.get(String(current[0]))
      }
    />
  );
}
