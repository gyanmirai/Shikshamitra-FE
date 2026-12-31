import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { Grid, Stack, Button, Popover, TextField, IconButton, Typography } from '@mui/material';

import {
  BLOOM_OPTIONS,
  STATUS_OPTIONS,
  DIFFICULTY_OPTIONS,
  QUESTION_TYPE_OPTIONS,
} from './question-bank-filter-labels';

export type QuestionFiltersState = Record<string, string | number | undefined> & {
  standardId?: string;
  subjectId?: string;
  chapterId?: string;
};
type Props = {
  advancedAnchorEl: HTMLElement | null;
  setAdvancedAnchorEl: (value: null) => void;
  advancedDraft: QuestionFiltersState;
  setAdvancedDraft: React.Dispatch<React.SetStateAction<QuestionFiltersState>>;
  handleApplyAdvancedFilters: () => void;
};
export default function QuestionFilters({
  advancedAnchorEl,
  setAdvancedAnchorEl,
  advancedDraft,
  setAdvancedDraft,
  handleApplyAdvancedFilters,
}: Props) {
  return (
    <Popover
      open={Boolean(advancedAnchorEl)}
      anchorEl={advancedAnchorEl}
      onClose={() => setAdvancedAnchorEl(null)}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      slotProps={{ paper: { sx: { p: 2, width: { xs: 320, sm: 460 }, borderRadius: 2 } } }}
    >
      <Stack spacing={1.5}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="subtitle2" fontWeight={700}>
            Advanced filters
          </Typography>
          <IconButton
            size="small"
            onClick={() => setAdvancedAnchorEl(null)}
            aria-label="Close filters"
          >
            <Iconify icon="mingcute:close-line" width={16} />
          </IconButton>
        </Stack>
        <Grid container spacing={1.5}>
          <Grid size={6}>
            <CustomSelect
              label="Question Type"
              options={QUESTION_TYPE_OPTIONS}
              value={advancedDraft.questionType || ''}
              onChange={(value) =>
                setAdvancedDraft((current) => ({
                  ...current,
                  questionType: Array.isArray(value) ? undefined : value || undefined,
                }))
              }
            />
          </Grid>
          <Grid size={6}>
            <CustomSelect
              label="Difficulty"
              options={DIFFICULTY_OPTIONS}
              value={advancedDraft.difficultyLevel || ''}
              onChange={(value) =>
                setAdvancedDraft((current) => ({
                  ...current,
                  difficultyLevel: Array.isArray(value) ? undefined : value || undefined,
                }))
              }
            />
          </Grid>
          <Grid size={6}>
            <CustomSelect
              label="Bloom's Level"
              options={BLOOM_OPTIONS}
              value={advancedDraft.bloomLevel || ''}
              onChange={(value) =>
                setAdvancedDraft((current) => ({
                  ...current,
                  bloomLevel: Array.isArray(value) ? undefined : value || undefined,
                }))
              }
            />
          </Grid>
          <Grid size={6}>
            <CustomSelect
              label="Status"
              options={STATUS_OPTIONS}
              value={advancedDraft.status || ''}
              onChange={(value) =>
                setAdvancedDraft((current) => ({
                  ...current,
                  status: Array.isArray(value) ? undefined : value || undefined,
                }))
              }
            />
          </Grid>
          <Grid size={12}>
            <TextField
              fullWidth
              size="small"
              label="Topic"
              value={advancedDraft.topicName || ''}
              onChange={(event) =>
                setAdvancedDraft((current) => ({
                  ...current,
                  topicName: event.target.value || undefined,
                }))
              }
            />
          </Grid>
          <Grid size={6}>
            <TextField
              fullWidth
              size="small"
              type="number"
              label="Marks"
              value={advancedDraft.marks || ''}
              onChange={(event) =>
                setAdvancedDraft((current) => ({
                  ...current,
                  marks: event.target.value || undefined,
                }))
              }
            />
          </Grid>
        </Grid>
        <Stack direction="row" justifyContent="flex-end" spacing={1}>
          <Button size="small" color="inherit" onClick={() => setAdvancedDraft({})}>
            Reset
          </Button>
          <Button size="small" variant="contained" onClick={handleApplyAdvancedFilters}>
            Apply Filters
          </Button>
        </Stack>
      </Stack>
    </Popover>
  );
}
