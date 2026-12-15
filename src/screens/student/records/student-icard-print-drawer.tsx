'use client';

import type { StudentDirectoryItem } from 'src/redux/student/records/student-records-types';
import type {
  IdCard,
  IdCardTemplate,
} from 'src/redux/student/records/student-record-documents-api';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionHeader } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { Box, Stack, Button, Skeleton, Typography } from '@mui/material';
import { useRef, useMemo, useState, useEffect, useLayoutEffect } from 'react';
import { useGetICardAssignmentClassesQuery } from 'src/redux/student/records/student-icard-assignment-api';
import {
  downloadRecordPdf,
  useExportRecordIdsMutation,
  usePreviewRecordIdsMutation,
  useGetRecordIdTemplatesQuery,
} from 'src/redux/student/records/student-record-documents-api';

import { useStudentDrawerExit } from '../components/use-student-drawer-exit';
import { StudentRecordICardPreview } from './components/student-record-icard-preview';
import StudentAssignmentDrawer from '../onboarding/student-setup/student-assignment-drawer';

type Props = {
  students: StudentDirectoryItem[];
  academicYearId: string;
  academicScope?: { boardIds: string[]; mediumIds: string[]; standardIds: string[] };
  contextInvalid: boolean;
  onClose: () => void;
};

export default function StudentICardPrintDrawer({
  students,
  academicYearId,
  academicScope,
  contextInvalid,
  onClose,
}: Props) {
  const exit = useStudentDrawerExit();
  const bulk = students.length > 1;
  const studentIds = useMemo(() => students.map(({ studentId }) => studentId), [students]);
  const [chosenId, setChosenId] = useState<string>();
  const [preview, setPreview] = useState<{
    template: IdCardTemplate;
    studentIds: string[];
    cards?: IdCard[];
  }>();
  const [loadPreview] = usePreviewRecordIdsMutation();
  const [exportCards, { isLoading: printing }] = useExportRecordIdsMutation();
  const pendingPrint = useRef<ReturnType<typeof exportCards> | null>(null);
  const templates = useGetRecordIdTemplatesQuery(undefined, {
    skip: contextInvalid,
    refetchOnMountOrArgChange: true,
  });
  const [boardId] = academicScope?.boardIds ?? [];
  const [mediumId] = academicScope?.mediumIds ?? [];
  const [standardId] = academicScope?.standardIds ?? [];
  const assignment = useGetICardAssignmentClassesQuery(
    { academicYearId, boardId, mediumId, standardId, skipCount: 0, maxResultCount: 1 },
    {
      skip:
        contextInvalid ||
        !boardId ||
        !mediumId ||
        !standardId ||
        !students.every((student) => student.standardId === standardId),
      refetchOnMountOrArgChange: true,
    }
  );
  const assignedId = assignment.isError
    ? undefined
    : assignment.currentData?.items.find((item) => item.standardId === standardId)?.templateId;
  const options = (templates.currentData ?? []).flatMap(({ id, name }) =>
    id ? [{ id, name }] : []
  );
  const selected = templates.currentData?.find(({ id }) => id && id === (chosenId ?? assignedId));
  const loadingTemplates = templates.isFetching || (!chosenId && assignment.isFetching);
  const readyTemplate =
    contextInvalid || templates.isError || loadingTemplates || exit.closing ? undefined : selected;
  const currentPreview =
    preview?.template === readyTemplate && preview?.studentIds === studentIds ? preview : undefined;
  const cards = currentPreview?.cards;

  useEffect(() => {
    if (!readyTemplate?.id) return undefined;
    const request = loadPreview({ studentIds, templateId: readyTemplate.id });
    let active = true;
    request.unwrap().then(
      (result) => {
        if (!active) return;
        const byStudent = new Map(result.map((card) => [card.studentId, card]));
        const ordered = studentIds.flatMap((id) => {
          const card = byStudent.get(id);
          return card?.templateSnapshot ? [card] : [];
        });
        setPreview({
          template: readyTemplate,
          studentIds,
          cards: ordered.length === studentIds.length ? ordered : undefined,
        });
      },
      () => {
        if (active) setPreview({ template: readyTemplate, studentIds });
      }
    );
    return () => {
      active = false;
      request.abort();
    };
  }, [loadPreview, readyTemplate, studentIds]);

  useLayoutEffect(
    () => () => {
      const request = pendingPrint.current;
      pendingPrint.current = null;
      request?.abort();
    },
    [contextInvalid]
  );

  const print = async () => {
    if (!readyTemplate?.id || !cards?.length || pendingPrint.current) return;
    const request = exportCards({
      studentIds,
      templateId: readyTemplate.id,
      cardsPerPage: cards[0].templateSnapshot.cardsPerPage,
    });
    pendingPrint.current = request;
    try {
      const pdf = await request.unwrap();
      if (pendingPrint.current !== request) return;
      if (!pdf.size || (pdf.type && !pdf.type.includes('pdf')))
        throw new Error('Invalid I-Card PDF');
      downloadRecordPdf(pdf, 'Student-I-Cards.pdf');
      shikshaMitraToast.success({ message: 'I-Card PDF downloaded.' });
    } catch (error) {
      if (pendingPrint.current !== request) return;
      const problem = parseApiProblemDetail(error);
      shikshaMitraToast.error({
        message:
          problem.errorCode === 'ShikshaMitra:IdentityCard:InvalidConfiguration'
            ? problem.detail
            : 'The I-Card PDF could not be downloaded. Please try again.',
      });
    } finally {
      if (pendingPrint.current === request) pendingPrint.current = null;
    }
  };

  return (
    <StudentAssignmentDrawer
      open={!exit.closing}
      onExited={exit.onExited}
      title={bulk ? 'Print I-Cards' : 'Print I-Card'}
      titleInfo="Choose a template for this print, preview the cards, and download a print-ready PDF."
      busy={printing}
      wide={bulk}
      onClose={() => {
        if (!pendingPrint.current) exit.closeAfterExit(onClose);
      }}
      context={
        <Box sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
          <CustomSelect
            label="Template"
            options={options}
            labelKey="name"
            valueKey="id"
            value={selected?.id ?? ''}
            onChange={(value) => {
              if (String(value) !== selected?.id) {
                setChosenId(String(value));
                setPreview(undefined);
              }
            }}
            disabled={contextInvalid || printing || templates.isError || !options.length}
            isLoading={templates.isLoading}
            isSearch
            fullWidth
          />
        </Box>
      }
      actions={
        <Stack direction="row" justifyContent="flex-end" sx={{ px: 2, py: 1.5 }}>
          <Button
            size="small"
            variant="contained"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.printer} />}
            loading={printing}
            disabled={!cards?.length}
            onClick={print}
          >
            {bulk ? 'Print I-Cards' : 'Print I-Card'}
          </Button>
        </Stack>
      }
    >
      <Stack spacing={1.5}>
        <FormSectionHeader
          title="I-Card Preview"
          icon={GlobalIcons.eye}
          descriptionTooltip="The print uses the card size and layout saved on the selected template."
        />
        {contextInvalid ? (
          <Typography role="alert" variant="body2">
            The academic year changed. Close the drawer and select students again.
          </Typography>
        ) : (
          <>
            {assignment.isError && (
              <StudentFeedback
                notificationKey="student-print-icard-default"
                severity="error"
                presentation="toast"
              >
                The class template could not be loaded. Choose a template to continue.
              </StudentFeedback>
            )}
            {loadingTemplates || (readyTemplate && !currentPreview) ? (
              <Box
                role="status"
                aria-label="Loading I-Card preview"
                sx={{ width: 1, maxWidth: 420, mx: 'auto' }}
              >
                <Skeleton
                  variant="rounded"
                  sx={{
                    height: 'auto',
                    aspectRatio:
                      readyTemplate?.orientation === 'Vertical' ? '260 / 420' : '420 / 260',
                  }}
                />
              </Box>
            ) : templates.isError ? (
              <StudentFeedback
                notificationKey="student-print-icard-templates"
                severity="error"
                presentation="toast"
              >
                I-Card templates could not be loaded. Reopen the drawer to try again.
              </StudentFeedback>
            ) : cards ? (
              <Box
                component="ul"
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: 'minmax(0, 1fr)',
                    md: bulk ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)',
                  },
                  gap: 2,
                  m: 0,
                  p: 0,
                  listStyle: 'none',
                }}
              >
                {cards.map((card, index) => (
                  <Box
                    component="li"
                    key={card.studentId}
                    sx={{ width: 1, maxWidth: 440, mx: 'auto' }}
                  >
                    <StudentRecordICardPreview
                      card={card}
                      studentName={
                        card.studentSnapshot.StudentName ?? students[index]?.firstName ?? undefined
                      }
                      eagerPhoto={!bulk}
                    />
                  </Box>
                ))}
              </Box>
            ) : currentPreview ? (
              <StudentFeedback
                notificationKey="student-print-icard-preview"
                severity="error"
                presentation="toast"
              >
                The selected cards could not be previewed. Choose a template again or reopen the
                drawer.
              </StudentFeedback>
            ) : (
              <Typography variant="body2" color="text.secondary">
                {options.length
                  ? 'Choose a template to preview the selected cards.'
                  : 'Create a template in I-Card Templates before printing.'}
              </Typography>
            )}
          </>
        )}
      </Stack>
    </StudentAssignmentDrawer>
  );
}
