import type { IData } from 'src/components/customizabaleTable/types';

import dayjs from 'dayjs';
import { useMemo } from 'react';
import { Label } from 'src/components/label';
import { Box, Stack, Tooltip, Checkbox, Typography } from '@mui/material';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

import { STATUS_COLOR, DIFFICULTY_COLOR } from './question-list';
import {
  BLOOM_OPTIONS,
  STATUS_OPTIONS,
  DIFFICULTY_OPTIONS,
  QUESTION_TYPE_OPTIONS,
} from './question-bank-filter-labels';

import type { QuestionRow } from './question-list';

function renderQuestion(render: (row: QuestionRow) => React.ReactNode) {
  return (_: unknown, row: IData) => render(row as QuestionRow);
}
type Choice = { value: string; label: string };
type Props = {
  classOptions: Choice[];
  eligibleQuestionIds: string[];
  filterChapterOptions: Choice[];
  filterSubjectOptions: Choice[];
  selectedQuestionIds: Set<string>;
  canAdd: boolean;
  canDelete: boolean;
  canView: boolean;
  isApproveLoading: boolean;
  isRejectLoading: boolean;
  handleToggleAllEligibleQuestions: () => void;
  handleToggleQuestion: (id: string) => void;
  setPreviewQuestion: (row: QuestionRow) => void;
  handleSubmitQuestion: (id: string) => void;
  handleApproveQuestion: (id: string) => void;
  setRejectQuestionId: (id: string) => void;
  handleDuplicateQuestion: (id: string) => void;
  setArchiveQuestionId: (id: string) => void;
  setDeleteQuestionId: (id: string) => void;
};
export function useQuestionBankColumns({
  classOptions,
  eligibleQuestionIds,
  filterChapterOptions,
  filterSubjectOptions,
  selectedQuestionIds,
  canAdd,
  canDelete,
  canView,
  isApproveLoading,
  isRejectLoading,
  handleToggleAllEligibleQuestions,
  handleToggleQuestion,
  setPreviewQuestion,
  handleSubmitQuestion,
  handleApproveQuestion,
  setRejectQuestionId,
  handleDuplicateQuestion,
  setArchiveQuestionId,
  setDeleteQuestionId,
}: Props) {
  return useMemo(
    () => [
      {
        id: 'selection',
        label: '',
        renderColumn: () => (
          <Tooltip title="Select all draft or rejected questions">
            <span>
              <Checkbox
                size="small"
                checked={
                  eligibleQuestionIds.length > 0 &&
                  selectedQuestionIds.size === eligibleQuestionIds.length
                }
                indeterminate={
                  selectedQuestionIds.size > 0 &&
                  selectedQuestionIds.size < eligibleQuestionIds.length
                }
                disabled={!eligibleQuestionIds.length}
                onChange={handleToggleAllEligibleQuestions}
                inputProps={{ 'aria-label': 'Select all questions eligible for review' }}
              />
            </span>
          </Tooltip>
        ),
        isFilter: false,
        isSort: false,
        width: 56,
        align: 'center' as const,
        sticky: true,
        stickyPosition: 'left' as const,
        excludeFromExport: true,
        render: renderQuestion((row) => {
          const isEligible = row.status === 1 || row.status === 4;
          return (
            <Tooltip
              title={
                isEligible ? 'Select question' : 'Only draft or rejected questions can be submitted'
              }
            >
              <span>
                <Checkbox
                  size="small"
                  checked={selectedQuestionIds.has(row.id)}
                  disabled={!isEligible}
                  onClick={(event) => event.stopPropagation()}
                  onChange={() => handleToggleQuestion(row.id)}
                  inputProps={{ 'aria-label': `Select question ${row.questionText}` }}
                />
              </span>
            </Tooltip>
          );
        }),
      },
      {
        id: 'questionText',
        label: 'Question',
        filterType: 'string' as const,
        minWidth: 280,
        sticky: true,
        stickyPosition: 'left' as const,
        render: renderQuestion((row) => (
          <Box>
            <Typography
              variant="body2"
              sx={{
                mb: row.tags?.length ? 0.5 : 0,
                display: '-webkit-box',
                WebkitBoxOrient: 'vertical',
                WebkitLineClamp: 2,
                overflow: 'hidden',
              }}
            >
              {row.questionText}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap>
              {QUESTION_TYPE_OPTIONS.find((item) => item.value === Number(row.questionType))
                ?.label || '—'}
              {' · '}
              {row.standardName || '—'}
            </Typography>
            {!!row.tags?.length && (
              <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                {row.tags.map((tag: string) => (
                  <Label
                    key={tag}
                    variant="soft"
                    color="default"
                    sx={{ fontSize: '0.75rem', px: 0.75 }}
                  >
                    {tag}
                  </Label>
                ))}
              </Stack>
            )}
          </Box>
        )),
      },
      {
        id: 'classification',
        label: 'Classification',
        filterType: 'string' as const,
        width: 240,
        render: renderQuestion((row) => (
          <Typography variant="body2" color="text.secondary" noWrap>
            {[row.subjectName, row.chapterName, row.topicName].filter(Boolean).join(' › ') || '—'}
          </Typography>
        )),
      },
      {
        id: 'questionType',
        label: 'Type',
        filterType: 'enum' as const,
        width: 170,
        enumOptions: QUESTION_TYPE_OPTIONS.map((q) => ({ value: q.label, label: q.label })),
        defaultHidden: true,
        render: (v: string | number) => (
          <Typography variant="body2">
            {QUESTION_TYPE_OPTIONS.find((q) => q.value === Number(v))?.label || v || '—'}
          </Typography>
        ),
      },
      {
        id: 'standardName',
        label: 'Class',
        filterType: 'string' as const,
        width: 120,
        render: renderQuestion((row) => (
          <Typography variant="body2" color="text.primary" noWrap>
            {row.standardName ||
              row.standard?.name ||
              classOptions.find((c) => c.value === row.standardId)?.label ||
              row.standardId ||
              '—'}
          </Typography>
        )),
      },
      {
        id: 'subjectName',
        label: 'Subject',
        filterType: 'string' as const,
        width: 140,
        defaultHidden: true,
        render: renderQuestion((row) => (
          <Typography variant="body2" color="text.primary" noWrap>
            {row.subjectName ||
              row.subject?.name ||
              filterSubjectOptions.find((s) => s.value === row.subjectId)?.label ||
              row.subjectId ||
              '—'}
          </Typography>
        )),
      },
      {
        id: 'chapterName',
        label: 'Chapter',
        filterType: 'string' as const,
        width: 150,
        defaultHidden: true,
        render: renderQuestion((row) => (
          <Typography variant="body2" color="text.primary" noWrap>
            {row.chapterName ||
              row.chapter?.chapterName ||
              row.chapter?.name ||
              (row.chapterNumber
                ? `${row.chapterNumber}. ${row.chapterName || ''}`
                : filterChapterOptions.find((c) => c.value === row.chapterId)?.label) ||
              row.chapterId ||
              '—'}
          </Typography>
        )),
      },
      {
        id: 'topicName',
        label: 'Topic',
        filterType: 'string' as const,
        width: 130,
        defaultHidden: true,
        render: renderQuestion((row) => (
          <Typography variant="body2" color="text.secondary" noWrap>
            {row.topicName || row.topic?.name || '—'}
          </Typography>
        )),
      },
      {
        id: 'marks',
        label: 'Marks',
        filterType: 'number' as const,
        width: 150,
        minWidth: 150,
        align: 'center' as const,
        render: (v: string | number) => (
          <Typography variant="body2" fontWeight={700}>
            {v ?? '—'}
          </Typography>
        ),
      },
      {
        id: 'difficultyLevel',
        label: 'Difficulty',
        filterType: 'enum' as const,
        width: 110,
        enumOptions: DIFFICULTY_OPTIONS.map((d) => ({ value: d.label, label: d.label })),
        render: (v: string | number) => (
          <Label
            variant="soft"
            color={DIFFICULTY_COLOR[Number(v)] || 'default'}
            sx={{ fontWeight: 600 }}
          >
            {DIFFICULTY_OPTIONS.find((d) => d.value === Number(v))?.label || '—'}
          </Label>
        ),
      },
      {
        id: 'bloomLevel',
        label: "Bloom's Level",
        filterType: 'enum' as const,
        width: 130,
        defaultHidden: true,
        enumOptions: BLOOM_OPTIONS.map((b) => ({ value: b.label, label: b.label })),
        render: (v: string | number) => (
          <Typography variant="body2" color="text.secondary" noWrap>
            {BLOOM_OPTIONS.find((b) => b.value === Number(v))?.label || '—'}
          </Typography>
        ),
      },
      {
        id: 'usedCount',
        label: 'Times Used',
        filterType: 'number' as const,
        width: 100,
        defaultHidden: true,
        align: 'center' as const,
        render: (v: string | number) => (
          <Typography variant="body2" color="text.secondary">
            {v ?? 0}
          </Typography>
        ),
      },
      {
        id: 'createdByTeacherId',
        label: 'Created By',
        filterType: 'string' as const,
        width: 140,
        defaultHidden: true,
        render: renderQuestion((row) => (
          <Typography variant="body2" color="text.secondary" noWrap>
            {row.createdByName ||
              row.createdByTeacher?.name ||
              row.createdByUserId ||
              row.createdByTeacherId ||
              '—'}
          </Typography>
        )),
      },
      {
        id: 'createdAt',
        label: 'Created On',
        filterType: 'date' as const,
        width: 120,
        defaultHidden: true,
        render: renderQuestion((row) => (
          <Typography variant="body2" color="text.secondary" noWrap>
            {row.createdAt ? dayjs(row.createdAt).format('DD-MM-YYYY') : '—'}
          </Typography>
        )),
      },
      {
        id: 'status',
        label: 'Status',
        filterType: 'enum' as const,
        sticky: true,
        stickyPosition: 'right' as const,
        width: 120,
        enumOptions: STATUS_OPTIONS.map((s) => ({ value: s.label, label: s.label })),
        render: (v: string | number) => (
          <Label
            variant="soft"
            color={STATUS_COLOR[Number(v)] || 'default'}
            sx={{ fontWeight: 700 }}
          >
            {STATUS_OPTIONS.find((s) => s.value === Number(v))?.label || '—'}
          </Label>
        ),
      },
      {
        id: 'actions',
        label: 'Actions',
        isFilter: false,
        isSort: false,
        width: 80,
        align: 'right' as const,
        sticky: true,
        stickyPosition: 'right' as const,
        render: renderQuestion((row) => {
          const actions = [
            ...(canView
              ? [
                  {
                    id: 'preview',
                    label: 'Preview',
                    icon: 'carbon:view-filled',
                    onClick: () => setPreviewQuestion(row),
                  },
                ]
              : []),
            ...(canAdd && (row.status === 1 || row.status === 4)
              ? [
                  {
                    id: 'submit',
                    label: 'Submit for review',
                    icon: 'mingcute:send-line',
                    onClick: () => handleSubmitQuestion(row.id),
                  },
                ]
              : []),
            ...(canAdd && row.status === 2
              ? [
                  {
                    id: 'approve',
                    label: 'Approve',
                    icon: 'mingcute:check-2-line',
                    color: 'success.main',
                    disabled: isApproveLoading,
                    onClick: () => handleApproveQuestion(row.id),
                  },
                  {
                    id: 'reject',
                    label: 'Reject',
                    icon: 'mingcute:close-line',
                    color: 'error.main',
                    disabled: isRejectLoading,
                    onClick: () => setRejectQuestionId(row.id),
                  },
                ]
              : []),
            ...(canAdd
              ? [
                  {
                    id: 'duplicate',
                    label: 'Duplicate',
                    icon: 'mingcute:copy-2-line',
                    onClick: () => handleDuplicateQuestion(row.id),
                  },
                ]
              : []),
            ...(canAdd && row.status !== 5
              ? [
                  {
                    id: 'archive',
                    label: 'Archive',
                    icon: 'mingcute:archive-line',
                    color: 'warning.main',
                    onClick: () => setArchiveQuestionId(row.id),
                  },
                ]
              : []),
            ...(canDelete && row.status === 1
              ? [
                  {
                    id: 'delete',
                    label: 'Delete',
                    icon: 'mingcute:delete-2-line',
                    color: 'error.main',
                    onClick: () => setDeleteQuestionId(row.id),
                  },
                ]
              : []),
          ];

          return <AdaptiveThreeDotsActions actions={actions} placement="right-top" />;
        }),
      },
    ],
    [
      classOptions,
      eligibleQuestionIds,
      filterChapterOptions,
      filterSubjectOptions,
      selectedQuestionIds,
      canAdd,
      canDelete,
      canView,
      isApproveLoading,
      isRejectLoading,
      handleToggleAllEligibleQuestions,
      handleToggleQuestion,
      setPreviewQuestion,
      handleSubmitQuestion,
      handleApproveQuestion,
      setRejectQuestionId,
      handleDuplicateQuestion,
      setArchiveQuestionId,
      setDeleteQuestionId,
    ]
  );
}
