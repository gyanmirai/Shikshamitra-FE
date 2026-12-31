'use client';

import type { RootState } from 'src/redux/store';
import type { IColumn } from 'src/components/customizabaleTable/types';

import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomDialog from 'src/components/customDialog';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, Chip, Stack, Button, Typography, DialogActions } from '@mui/material';
import { FormSectionHeader } from 'src/components/form-section-card/section-header';
import { useGetQuestionsQuery } from 'src/redux/academicAPI/ExaminationApi/QuestionBankApi/question-bank-api';

// ─── Constants ────────────────────────────────────────────────────────────────

const QUESTION_TYPE_OPTIONS = [
  { value: 1, label: 'MCQ – Single Correct' },
  { value: 2, label: 'MCQ – Multiple Correct' },
  { value: 3, label: 'True / False' },
  { value: 4, label: 'Fill in the Blank' },
  { value: 5, label: 'Short Answer' },
  { value: 6, label: 'Long Answer' },
  { value: 7, label: 'Match the Following' },
  { value: 8, label: 'Assertion & Reason' },
  { value: 9, label: 'Case Study' },
  { value: 10, label: 'Diagram Based' },
  { value: 11, label: 'Practical' },
];

const DIFFICULTY_OPTIONS = [
  { value: 1, label: 'Easy' },
  { value: 2, label: 'Medium' },
  { value: 3, label: 'Hard' },
];

const STATUS_OPTIONS = [
  { value: 1, label: 'Draft' },
  { value: 2, label: 'Submitted' },
  { value: 3, label: 'Approved' },
  { value: 4, label: 'Rejected' },
  { value: 5, label: 'Archived' },
];

const STATUS_COLOR: Record<number, 'default' | 'info' | 'success' | 'error' | 'warning'> = {
  1: 'default',
  2: 'info',
  3: 'success',
  4: 'error',
  5: 'warning',
};

const DIFFICULTY_COLOR: Record<number, 'success' | 'warning' | 'error'> = {
  1: 'success',
  2: 'warning',
  3: 'error',
};

// ─── Props ────────────────────────────────────────────────────────────────────

interface ChapterQuestionsDialogProps {
  open: boolean;
  onClose: () => void;
  chapterId: string;
  subjectId?: string;
  standardId?: string;
  chapterName?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ChapterQuestionsDialog({
  open,
  onClose,
  chapterId,
  subjectId,
  standardId,
  chapterName,
}: ChapterQuestionsDialogProps) {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const academicYearId = currentYear?.id;

  const { data, isFetching } = useGetQuestionsQuery(
    {
      academicYearId,
      standardId,
      subjectId,
      chapterId,
      pageSize: 300,
    },
    { skip: !open || !chapterId || !academicYearId }
  );

  const columns = useMemo<IColumn[]>(
    () => [
      {
        id: 'questionText',
        label: 'Question',
        filterType: 'string' as const,
        minWidth: 260,
        sticky: true,
        render: (_: unknown, row) => (
          <Stack spacing={1}>
            <Typography variant="body2">{row.questionText}</Typography>
            {!!row.tags?.length && (
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {row.tags.map((tag: string) => (
                  <Chip key={tag} size="small" label={tag} variant="soft" />
                ))}
              </Stack>
            )}
          </Stack>
        ),
      },
      {
        id: 'questionType',
        label: 'Type',
        filterType: 'enum' as const,
        width: 160,
        enumOptions: QUESTION_TYPE_OPTIONS,
        render: (v: number) => (
          <Typography variant="caption" fontSize="13px">
            {QUESTION_TYPE_OPTIONS.find((q) => q.value === v)?.label || '—'}
          </Typography>
        ),
      },
      {
        id: 'marks',
        label: 'Marks',
        filterType: 'number' as const,
        width: 80,
        align: 'center' as const,
        render: (v: number) => <Typography variant="caption">{v}</Typography>,
      },
      {
        id: 'difficultyLevel',
        label: 'Difficulty',
        filterType: 'enum' as const,
        width: 110,
        enumOptions: DIFFICULTY_OPTIONS,
        render: (v: number) => (
          <Chip
            size="small"
            variant="soft"
            label={DIFFICULTY_OPTIONS.find((d) => d.value === v)?.label || '—'}
            color={DIFFICULTY_COLOR[v] || 'default'}
          />
        ),
      },
      {
        id: 'status',
        label: 'Status',
        filterType: 'enum' as const,
        width: 110,
        sticky: true,
        enumOptions: STATUS_OPTIONS,
        render: (v: number) => (
          <Chip
            size="small"
            variant="soft"
            color={STATUS_COLOR[v] || 'default'}
            label={STATUS_OPTIONS.find((s) => s.value === v)?.label || '—'}
          />
        ),
      },
    ],
    []
  );

  return (
    <CustomDialog
      open={open}
      handleClose={onClose}
      title={`Questions for ${chapterName || 'Chapter'}`}
      titleInfo="Review questions linked to this chapter in the selected academic year."
      maxWidth="lg"
      hasForm={false}
      guardUnsavedChanges={false}
    >
      <Box sx={{ p: 2, flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <FormSectionHeader
          title="Chapter Questions"
          icon="mdi:help-box-outline"
          descriptionTooltip="Question text, type, marks and status are shown for the linked chapter."
        />
        <CustomizableTable
          tableId="chapter-questions-view"
          tableTitle={`${data?.items?.length ?? 0} Question${data?.items?.length === 1 ? '' : 's'}`}
          columns={columns}
          data={data?.items || []}
          isLoading={isFetching}
          noDataText="No questions for this chapter yet"
        />
      </Box>
      <DialogActions sx={{ flexShrink: 0 }}>
        <Button
          type="button"
          variant="outlined"
          color="inherit"
          size="small"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          onClick={onClose}
        >
          Close
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
