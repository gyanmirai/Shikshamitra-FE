import type {
  AdmissionNumberKind,
  AdmissionNumberScope,
  AdmissionNumberingBoard,
  AdmissionNumberingContext,
} from 'src/redux/student/admissions/admission-numbering-api';

import CustomSelect from 'src/components/custom-select';
import {
  Radio,
  Stack,
  FormLabel,
  RadioGroup,
  Typography,
  FormControl,
  FormControlLabel,
} from '@mui/material';

const choiceStyle = (selected: boolean) => ({
  m: 0,
  minWidth: 0,
  p: 1,
  border: 1,
  borderRadius: 1,
  borderColor: selected ? 'primary.main' : 'divider',
  bgcolor: selected ? 'action.selected' : 'background.paper',
  '& .MuiFormControlLabel-label': { minWidth: 0 },
});

export function AdmissionNumberingScopeFields({
  context,
  boards,
  disabled,
  onChange,
}: {
  context: AdmissionNumberingContext;
  boards: AdmissionNumberingBoard[];
  disabled: boolean;
  onChange: (context: AdmissionNumberingContext) => void;
}) {
  const scope = context.scope ?? 0;
  return (
    <Stack spacing={2}>
      <FormControl disabled={disabled}>
        <FormLabel sx={{ typography: 'subtitle2', mb: 1, color: 'text.primary' }}>
          Number Type
        </FormLabel>
        <RadioGroup
          aria-label="Number Type"
          value={context.kind}
          onChange={(_, value) => onChange({ kind: Number(value) as AdmissionNumberKind })}
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
            gap: 1,
          }}
        >
          {(
            [
              { value: 0, label: 'Inquiry' },
              { value: 1, label: 'Registration' },
            ] as const
          ).map((option) => (
            <FormControlLabel
              key={option.value}
              value={option.value}
              control={<Radio size="small" />}
              label={<Typography variant="subtitle2">{option.label}</Typography>}
              sx={choiceStyle(context.kind === option.value)}
            />
          ))}
        </RadioGroup>
      </FormControl>
      <FormControl disabled={disabled}>
        <FormLabel sx={{ typography: 'subtitle2', mb: 1, color: 'text.primary' }}>
          Numbering Scope
        </FormLabel>
        <RadioGroup
          aria-label="Numbering Scope"
          value={scope}
          onChange={(_, value) => {
            const selected = Number(value) as AdmissionNumberScope;
            onChange({
              kind: context.kind,
              scope: selected,
              boardType: selected === 1 ? boards[0]?.boardType : null,
            });
          }}
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
            gap: 1,
          }}
        >
          {(
            [
              { value: 0, label: 'School-wide', description: 'One counter for all boards' },
              { value: 1, label: 'Board-wise', description: 'Separate counter for each board' },
            ] as const
          ).map((option) => (
            <FormControlLabel
              key={option.value}
              value={option.value}
              control={<Radio size="small" />}
              label={
                <Stack spacing={0.25}>
                  <Typography variant="subtitle2">{option.label}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {option.description}
                  </Typography>
                </Stack>
              }
              sx={choiceStyle(scope === option.value)}
            />
          ))}
        </RadioGroup>
      </FormControl>
      {scope === 1 && (
        <CustomSelect
          label="Board"
          value={context.boardType == null ? '' : String(context.boardType)}
          options={boards.map((board) => ({ value: String(board.boardType), label: board.code }))}
          size="small"
          fullWidth
          disabled={disabled || !boards.length}
          formControlProps={{ required: true }}
          helperText={
            !boards.length ? 'No boards are available for this academic year.' : undefined
          }
          onChange={(value) => onChange({ kind: context.kind, scope, boardType: Number(value) })}
        />
      )}
    </Stack>
  );
}
