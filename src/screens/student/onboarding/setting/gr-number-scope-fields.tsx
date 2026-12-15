import type { ReactNode } from 'react';

import { useId } from 'react';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import {
  Box,
  Radio,
  Stack,
  FormLabel,
  RadioGroup,
  Typography,
  FormControl,
  FormHelperText,
  FormControlLabel,
} from '@mui/material';

import { visuallyHiddenValidationText } from './onboarding-settings-drawer';

import type { OnboardingAcademicStructureOptions } from './onboarding-academic-applicability';
import type {
  GrUniquenessScope,
  GrNumberConfiguration,
} from '../onboarding-settings-model';

const scopes = [
  { value: 'section', label: 'Selected section only' },
  { value: 'board', label: 'All sections in this board' },
] as const;

function changeGrPath(
  boardId: string,
  scope?: GrUniquenessScope,
  sectionIds: string[] = []
): Partial<GrNumberConfiguration> {
  return {
    grUniquenessScope: scope,
    boardMode: 'selected',
    boardIds: boardId ? [boardId] : [],
    mediumMode: 'all',
    academicMediumIds: [],
    stageMode: scope === 'section' ? 'selected' : 'all',
    academicMediumStageIds: sectionIds,
    classMode: 'all',
    standardIds: [],
    divisionMode: 'all',
    divisionIds: [],
    campusMode: 'all',
    campusIds: [],
    applicableProfileIds: [],
    includeFutureStructures: false,
  };
}

function getBoardSections(options: OnboardingAcademicStructureOptions, boardId: string) {
  const sections = new Map<string, { label: string; ids: string[] }>();
  options.stages
    .filter((section) => section.boardId === boardId)
    .forEach((section) => {
      const key = section.label.toLowerCase();
      const existing = sections.get(key);
      if (existing) {
        existing.ids.push(section.id);
      } else {
        sections.set(key, { label: section.label, ids: [section.id] });
      }
    });
  return Array.from(sections.values());
}

export function GrNumberScopeFields({
  value,
  options,
  legacyPath,
  boardError,
  scopeError,
  sectionError,
  hideValidationText,
  onChange,
}: {
  value: GrNumberConfiguration;
  options: OnboardingAcademicStructureOptions;
  legacyPath?: ReactNode;
  boardError?: string;
  scopeError?: string;
  sectionError?: string;
  hideValidationText: boolean;
  onChange: (value: Partial<GrNumberConfiguration>) => void;
}) {
  const groupId = useId();
  const validationTextSx = hideValidationText ? visuallyHiddenValidationText : undefined;
  const boardId = value.boardIds[0] ?? '';
  const scope = value.grUniquenessScope;
  const sections = getBoardSections(options, boardId);
  const sectionId = sections.find((section) =>
    section.ids.includes(value.academicMediumStageIds[0])
  )?.ids[0] ?? '';

  return (
    <Stack spacing={2}>
      {legacyPath || (
        <ShakingTextField error={Boolean(boardError)}>
          <CustomSelect
            size="small"
            required
            label="Board"
            value={boardId}
            options={options.boards.map((board) => ({ value: board.id, label: board.label }))}
            disabled={!options.boards.length}
            error={Boolean(boardError)}
            helperText={boardError}
            helperTextProps={boardError ? { sx: validationTextSx } : undefined}
            onChange={(id) => onChange(changeGrPath(String(id), scope))}
          />
        </ShakingTextField>
      )}
      <FormControl required={!legacyPath} error={Boolean(scopeError)}>
        <FormLabel id={groupId} sx={{ typography: 'body2', mb: 0.75 }}>
          GR number scope
        </FormLabel>
        <RadioGroup
          aria-labelledby={groupId}
          aria-describedby={scopeError ? `${groupId}-error` : undefined}
          aria-invalid={Boolean(scopeError)}
          value={scope ?? ''}
          onChange={(_, selected) => onChange(changeGrPath(boardId, selected as GrUniquenessScope))}
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
            gap: 1,
          }}
        >
          {scopes.map(({ value: choice, label }) => (
            <FormControlLabel
              key={choice}
              value={choice}
              control={<Radio size="small" />}
              label={<Typography variant="body2">{label}</Typography>}
              sx={{
                m: 0,
                minWidth: 0,
                p: 0.5,
                border: 1,
                borderRadius: 1,
                borderColor: scope === choice ? 'primary.main' : 'divider',
                bgcolor: scope === choice ? 'action.selected' : undefined,
              }}
            />
          ))}
        </RadioGroup>
        {scopeError && (
          <FormHelperText id={`${groupId}-error`} sx={validationTextSx}>
            {scopeError}
          </FormHelperText>
        )}
        {legacyPath && (
          <FormHelperText sx={{ mx: 0 }}>
            Uses the current GR uniqueness rules for each board.
          </FormHelperText>
        )}
      </FormControl>
      {scope === 'section' && (
        <ShakingTextField error={Boolean(sectionError)}>
          <CustomSelect
            size="small"
            required
            label="Section"
            value={sectionId}
            disabled={!boardId || !sections.length}
            options={sections.map((section) => ({ value: section.ids[0], label: section.label }))}
            error={Boolean(sectionError)}
            helperText={
              sectionError || (boardId && !sections.length ? 'No sections are set up for this board.' : undefined)
            }
            helperTextProps={sectionError ? { sx: validationTextSx } : undefined}
            onChange={(id) =>
              onChange(changeGrPath(boardId, scope, sections.find((section) => section.ids[0] === id)?.ids))
            }
          />
        </ShakingTextField>
      )}
    </Stack>
  );
}

export function GrNumberReview({
  value,
  options,
  formatExample,
  range,
  nextNumber,
  legacy,
}: {
  value: GrNumberConfiguration;
  options: OnboardingAcademicStructureOptions;
  formatExample?: string;
  range?: string;
  nextNumber?: { label: string; value: string };
  legacy: boolean;
}) {
  const board = options.boards.find((option) => option.id === value.boardIds[0]);
  const boardSections = getBoardSections(options, board?.id ?? '');
  const sectionNames = boardSections.filter((section) =>
    value.grUniquenessScope === 'board' ||
    section.ids.some((id) => value.academicMediumStageIds.includes(id))
  ).map((section) => section.label).join(', ');
  const sectionFallback = {
    board: 'All sections',
    section: 'Choose a section',
  };
  const coveredSections = !board
    ? 'Choose a board'
    : sectionNames || (value.grUniquenessScope
      ? sectionFallback[value.grUniquenessScope]
      : legacy ? 'Uses the saved academic path' : 'Choose a GR number scope');
  let uniquenessNote;
  if (value.grUniquenessScope === 'board') {
    uniquenessNote = board && `GR numbers must be unique across all sections in ${board.label}.`;
  } else if (value.grUniquenessScope === 'section' && sectionNames) {
    uniquenessNote = `GR numbers must be unique within ${sectionNames} in this board.`;
  }
  const rows = [
    { label: 'Board', value: board?.label ?? '—' },
    { label: 'Sections covered', value: coveredSections },
    { label: 'Number range', value: range ?? '—' },
    { label: 'Format example', value: formatExample ?? '—' },
    ...(nextNumber ? [nextNumber] : []),
  ];

  return (
    <>
      <Box
        component="dl"
        sx={{
          m: 0,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
          gap: 1.5,
        }}
      >
        {rows.map((row) => (
          <Box key={row.label} sx={{ minWidth: 0 }}>
            <Typography component="dt" variant="caption" color="text.secondary">
              {row.label}
            </Typography>
            <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
              {row.value}
            </Typography>
          </Box>
        ))}
      </Box>
      <Typography variant="caption" color="text.secondary">
        {[uniquenessNote, 'Existing GR numbers stay the same.'].filter(Boolean).join(' ')}
      </Typography>
    </>
  );
}
