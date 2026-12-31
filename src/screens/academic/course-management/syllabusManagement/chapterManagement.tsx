'use client';

import type { RootState } from 'src/redux/store';
import type { Standards, Organization } from 'src/types/school';

import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { academicErrorText } from 'src/utils/academic-error';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { academicPermissions } from 'src/constants/academic-menu';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { Box, Card, Stack, Button, MenuItem, MenuList } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { useGetSubjectAssignmentsQuery } from 'src/redux/academicAPI/CurriculumManagementApi/Subject-AssignmentApi.ts/subject-assignment-api';
import {
  useDeleteChapterMutation,
  useGetChaptersByStandardQuery,
} from 'src/redux/academicAPI/CurriculumManagementApi/Subject-AssignmentApi.ts/Chapter-management-api';

import { AddNewChapter } from './addChapterForm';
import { subjectTempData } from '../subjectsData';
import ChapterTable from './components/chapterTable';
import ChapterDocuments from './components/chapterDocuments';
import { readChapterDraft, clearChapterDraft } from './chapterDraft';
import BulkChapterForm from './components/bulkChapterForm/BulkChapterForm';
import { SubjectAssignmentStatus } from '../../curriculum-management/subjectAssignment/enum/subjectType';
import {
  resolveSyllabusSubject,
  buildSyllabusSubjectOptions,
  type SyllabusAssignmentItem,
} from './subjectOptions';

import type { ChapterDraft } from './chapterDraft';
import type { IChapter, SubjectOption } from './type';

const Subjects = () => {
  const router = useRouter();
  const [allClass, setAllClass] = useState<Standards[]>([]);
  const [deleteChapter, { isLoading: isDeleteLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteChapterMutation,
  });
  const { permissions, user, sessionContext, isAuthenticated } = useSelector(
    (state: RootState) => state.auth
  );

  // Permission checks
  const canAdd = hasGrantedPermission(
    permissions,
    `${academicPermissions.curriculum.chaptersManagement}.Add`
  );
  const canView = hasGrantedPermission(
    permissions,
    `${academicPermissions.curriculum.chaptersManagement}.View`
  );
  const canDelete = hasGrantedPermission(
    permissions,
    `${academicPermissions.curriculum.chaptersManagement}.Delete`
  );

  const [classes, setClasses] = useState<string>('');
  const [classId, setClassId] = useState<string>('');
  const [divisionId, setDivisionId] = useState<string>('all');
  const [subjectId, setSubjectId] = useState<string>(''); // plain item.id — used for API
  const [subjectSelectValue, setSubjectSelectValue] = useState<string>(''); // composite key — used for dropdown display
  const { currentMedium: medium, currentYear } = useSelector(
    (state: RootState) => state.globalState
  );
  const [subject, setSubject] = useState<string>('');
  const chapterDialog = useBoolean();
  const viewDocumentDialog = useBoolean();
  const deleteDialog = useBoolean();
  const addChapterDialog = useBoolean();
  const bulkChapterDialog = useBoolean();
  const [subjectData] = useState(subjectTempData);
  const [, setDialogData] = useState<
    { divisionName: string; chapters: unknown[]; progress: number }[]
  >([]);
  const [selectedChapter, setSelectedChapter] = useState<IChapter | null>(null);
  const [isEditMode, setIsEditMode] = useState<boolean>(false);

  const [dirty, setDirty] = useState(false);
  const [draft, setDraft] = useState<ChapterDraft | null>(null);
  const [restoring, setRestoring] = useState(false);
  const scope = useMemo(() => {
    const tenantId = sessionContext?.tenantId || user?.tenantid;
    if (!isAuthenticated || !tenantId || !user?.sub || !medium?.id || !currentYear?.id) return null;
    return { tenantId, userId: user.sub, mediumId: medium.id, yearId: currentYear.id };
  }, [
    isAuthenticated,
    sessionContext?.tenantId,
    user?.tenantid,
    user?.sub,
    medium?.id,
    currentYear?.id,
  ]);
  const draftContext = useMemo(
    () => ({
      classId,
      divisionId,
      subjectId,
      subjectSelectValue,
      chapterId: selectedChapter?.id || null,
    }),
    [classId, divisionId, subjectId, subjectSelectValue, selectedChapter?.id]
  );
  const discardDraft = useCallback(() => {
    if (scope) clearChapterDraft(scope);
    setDirty(false);
    setDraft(null);
  }, [scope]);
  const navigation = useUnsavedNavigation(addChapterDialog.value && dirty, {
    title: 'Discard changes?',
    push: router.push,
    guardContextChanges: true,
    onNavigationApproved: () => {
      discardDraft();
      addChapterDialog.onFalse();
      setSelectedChapter(null);
      setIsEditMode(false);
    },
  });

  const handleEyeClick = (subjectName: string) => {
    const selectedClassData = subjectData.classes.find(
      (cls: { name: string }) => cls.name === classes
    );

    const allDivisionChapters =
      selectedClassData?.divisions.map(
        (division: {
          name: string;
          subjects: { name: string; chapters?: unknown[]; progress?: number }[];
        }) => {
          const subjectDataOfClass = division.subjects.find((sub) => sub.name === subjectName);

          return {
            divisionName: division.name,
            chapters: subjectDataOfClass?.chapters || [],
            progress: subjectDataOfClass?.progress || 0,
          };
        }
      ) || [];

    setDialogData(allDivisionChapters);
    chapterDialog.onTrue();
  };

  // Menu actions for table rows
  const actions = useCallback(
    (actionProps: { popover: { onClose: () => void } }) => (
      <MenuList>
        <MenuItem
          onClick={() => {
            actionProps.popover.onClose();
          }}
        >
          <Iconify icon="mdi:arrow-right-circle" sx={{ mr: 2 }} />
          Add Learning Resources
        </MenuItem>
      </MenuList>
    ),
    []
  );

  const {
    currentData: subjectOptionsData,
    isLoading: isSubjectOptionsLoading,
    isFetching: isSubjectOptionsFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetSubjectAssignmentsQuery,
    params: {
      academicMediumId: medium?.id,
      standardId: classId,
      // The endpoint is paginated by elective group. Syllabus needs every
      // constituent subject in the selected class, not just the first page.
      page: 0,
      pageSize: 100,
      status: SubjectAssignmentStatus.Published,
    },
    options: {
      skip: !medium?.id || !classId,
    },
  });

  const {
    currentData: chapterResponse,
    isLoading: isChapterLoading,
    isFetching: isChapterFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetChaptersByStandardQuery,
    params: {
      standardId: classId,
      subjectId,
      ...(divisionId && divisionId !== 'all' ? { divisionId } : {}),
    },
    options: {
      skip: !classId || !subjectId,
    },
  });

  const handleClose = (_e: unknown, isSubmit?: boolean) => {
    const close = () => {
      discardDraft();
      addChapterDialog.onFalse();
      setIsEditMode(false);
      setSelectedChapter(null);
    };
    if (isSubmit) close();
    else navigation.requestNavigation(close);
  };

  const handleBulkClose = () => bulkChapterDialog.onFalse();
  const closeDocumentsDialog = () => {
    viewDocumentDialog.onFalse();
    setSelectedChapter(null);
  };

  const chapterRows = useMemo(
    () => (subjectId ? chapterResponse || [] : []) as IChapter[],
    [chapterResponse, subjectId]
  );
  const divisionOptions = useMemo(
    () => [
      { id: 'all', name: 'All Divisions' },
      ...(allClass.find((standard) => standard.id === classId)?.divisions || []),
    ],
    [allClass, classId]
  );

  const initializedScope = useRef('');
  useEffect(() => {
    const allClasses =
      medium?.educationMediumStages?.flatMap((stage: Organization) => stage.standards || []) || [];

    setAllClass(allClasses);
    if (!allClasses.length) return;
    const contextKey = JSON.stringify([medium?.id, scope, canAdd]);
    if (initializedScope.current === contextKey) return;
    initializedScope.current = contextKey;
    const saved = scope && canAdd ? readChapterDraft(scope) : null;
    const matchingClass =
      saved && allClasses.find((standard: Standards) => standard.id === saved.context.classId);
    if (saved && matchingClass) {
      setDraft(saved);
      setRestoring(true);
      setClasses(matchingClass.name);
      setClassId(matchingClass.id);
      setDivisionId(saved.context.divisionId);
      setSubjectId(saved.context.subjectId);
      setSubjectSelectValue(saved.context.subjectSelectValue);
      return;
    }
    setDraft(null);
    setRestoring(false);
    setSubjectId('');
    setSubjectSelectValue('');
    setSubject('');
    setClasses(allClasses[0]?.name || '');
    setClassId(allClasses[0]?.id || '');
    setDivisionId('all');
  }, [medium, scope, canAdd]);

  useEffect(() => {
    if (
      !restoring ||
      !draft ||
      !subjectOptionsData ||
      isSubjectOptionsLoading ||
      isSubjectOptionsFetching ||
      isChapterLoading ||
      isChapterFetching ||
      !chapterResponse
    )
      return;
    if (
      !buildSyllabusSubjectOptions(
        (subjectOptionsData.data?.items || []) as SyllabusAssignmentItem[]
      ).some((option) => option.value === draft.context.subjectSelectValue)
    ) {
      discardDraft();
      setRestoring(false);
      return;
    }
    const resolved = resolveSyllabusSubject(
      draft.context.subjectSelectValue,
      (subjectOptionsData.data?.items || []) as SyllabusAssignmentItem[]
    );
    if (resolved.subjectId !== subjectId) return;
    setSubject(resolved.label || '');
    const chapter = draft.context.chapterId
      ? chapterRows.find(
          (row) =>
            row.id === draft.context.chapterId &&
            row.standardId === classId &&
            row.subjectId === subjectId
        )
      : null;
    if (draft.context.chapterId && !chapter) {
      discardDraft();
      setRestoring(false);
      shikshaMitraToast.error({
        message: 'The chapter for your unsaved changes is no longer available.',
      });
      return;
    }
    setSelectedChapter(chapter || null);
    setIsEditMode(Boolean(chapter));
    addChapterDialog.onTrue();
    setRestoring(false);
  }, [
    restoring,
    draft,
    subjectOptionsData,
    isSubjectOptionsLoading,
    isSubjectOptionsFetching,
    isChapterLoading,
    isChapterFetching,
    chapterResponse,
    subjectId,
    classId,
    chapterRows,
    discardDraft,
    addChapterDialog,
  ]);

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Custom breadcrumbs component for navigation and page header */}
      {addChapterDialog.value ? (
        <CustomBreadcrumbs
          sx={{ mb: 1, px: 1 }}
          // heading={selectedChapter ? 'Update Chapter' : 'Add Chapter'}
          heading="Syllabus"
          description={
            selectedChapter
              ? 'Edit chapter details including name, sequence, and learning materials. Review and update chapter content to maintain curriculum accuracy and effectiveness.'
              : 'Add a new chapter to the selected subject and class. Specify chapter details, sequence, and attach relevant learning materials to build the curriculum structure.'
          }
          links={[
            // Links for form view (adding/editing chapter)
            { name: 'Academics', href: '/academic/dashboard' },
            { name: 'Curriculum', href: '/academic/curriculumSubjects' },
            { name: 'Syllabus' },
            // { name: selectedChapter ? 'Update Chapter' : 'Add Chapter' },
          ]}
          isBack
          onBack={() => handleClose(null, false)}
        />
      ) : (
        <CustomBreadcrumbs
          heading="Syllabus"
          description="Select a class and subject to manage chapters, including the chapter name, number, and associated learning materials."
          links={[
            { name: 'Academics', href: '/academic/dashboard' },
            { name: 'Curriculum', href: '/academic/curriculumSubjects' },
            { name: 'Syllabus' },
          ]}
        />
      )}
      {/* Conditional rendering based on form state */}
      {addChapterDialog.value ? (
        // Form view for adding/editing chapters
        <Card sx={{ height: '100%', boxShadow: 'var(--shadows-4)' }}>
          <AddNewChapter
            onClose={handleClose}
            onSubmit={() => {}}
            initialValues={selectedChapter}
            isEdit={isEditMode}
            className={classes}
            subject={subject}
            classId={classId}
            subjectId={subjectId}
            existingChapters={chapterResponse || []}
            draft={draft}
            draftScope={scope}
            draftContext={draftContext}
            onDirtyChange={setDirty}
          />
        </Card>
      ) : (
        // Table view for displaying chapters
        <>
          {/* Filter controls for class and subject selection */}
          <Card sx={{ boxShadow: 'var(--shadows-4)', p: 1, mb: 1 }}>
            <Box
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 1,
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))',
                  flex: '1 1 600px',
                  minWidth: 0,
                  gap: 1,
                }}
              >
                <CustomSelect
                  label="Class"
                  name="class"
                  options={allClass}
                  valueKey="id"
                  labelKey="name"
                  formControlProps={{ sx: { minWidth: 0, width: '100%' } }}
                  value={classId}
                  onChange={(value) => {
                    const standard = allClass.find((std) => std.id === value);
                    setClasses(standard?.name || '');
                    setClassId(value as string);
                    // Reset subject selection when class changes
                    setDivisionId('all');
                    setSubjectId('');
                    setSubjectSelectValue('');
                    setSubject('');
                  }}
                />
                <CustomSelect
                  label="Division"
                  name="division"
                  options={divisionOptions}
                  valueKey="id"
                  labelKey="name"
                  disabled={!classId}
                  value={divisionId || 'all'}
                  onChange={(value) => setDivisionId(value as string)}
                  formControlProps={{ sx: { minWidth: 0, width: '100%' } }}
                />
                <CustomSelect
                  options={
                    buildSyllabusSubjectOptions(
                      (subjectOptionsData?.data?.items || []) as SyllabusAssignmentItem[]
                    ) as SubjectOption[]
                  }
                  value={subjectSelectValue}
                  disabled={!classes}
                  onChange={(val) => {
                    const strVal = String(val);
                    const resolved = resolveSyllabusSubject(
                      strVal,
                      (subjectOptionsData?.data?.items || []) as SyllabusAssignmentItem[]
                    );

                    // Resolve the individual subjectId for API calls.
                    // Elective: composite "assignmentId::subjectId" — extract the individual subjectId.
                    // Regular: value is item.id (assignment record) — look up subjects[0].subjectId.
                    const resolvedSubjectId = resolved.subjectId || strVal;

                    const label = (() => {
                      if (strVal.includes('::')) {
                        // Composite key: "assignmentId::subjectId"
                        const [groupId, subId] = strVal.split('::');
                        const groupItem = subjectOptionsData?.data?.items?.find(
                          (item: { id: string }) => item.id === groupId
                        );
                        const matchedSub = groupItem?.subjects?.find(
                          (sub: { subjectId?: string }, idx: number) =>
                            (sub.subjectId || String(idx)) === subId
                        );
                        return matchedSub?.subjectName || '';
                      }
                      // Regular subject — value is item.id (assignment record)
                      const selected = subjectOptionsData?.data?.items?.find(
                        (item: { id: string }) => item.id === strVal
                      );
                      return (
                        selected?.subjects?.[0]?.subject?.name ||
                        selected?.subjects?.[0]?.subjectName ||
                        ''
                      );
                    })();

                    setSubject(resolved.label || label);
                    setSubjectSelectValue(strVal); // composite key — keeps dropdown display in sync
                    setSubjectId(resolvedSubjectId); // individual subjectId — used for API calls
                  }}
                  label="Subject"
                  valueKey="value"
                  labelKey="label"
                  isLoading={isSubjectOptionsLoading || isSubjectOptionsFetching}
                  formControlProps={{ sx: { minWidth: 0, width: '100%' } }}
                />
              </Box>
              {canAdd && (
                <Stack
                  direction="row"
                  gap={1}
                  flexWrap="wrap"
                  justifyContent="flex-end"
                  sx={{ ml: 'auto', maxWidth: 1 }}
                >
                  <Button
                    size="small"
                    startIcon={<Iconify icon="mdi:cloud-upload-outline" width={18} />}
                    variant="outlined"
                    onClick={() => {
                      bulkChapterDialog.onTrue();
                    }}
                    disabled={!classes || !subject}
                  >
                    Bulk Add
                  </Button>
                  <Button
                    size="small"
                    startIcon={<Iconify icon="mdi:plus" width={18} />}
                    variant="contained"
                    onClick={() => {
                      setSelectedChapter(null);
                      setIsEditMode(false);
                      addChapterDialog.onTrue();
                    }}
                    disabled={!classes || !subject}
                  >
                    Add Chapter
                  </Button>
                </Stack>
              )}
            </Box>
          </Card>

          {/* Table component for displaying chapter data */}
          <ChapterTable
            canAdd={canAdd}
            canView={canView}
            canDelete={canDelete}
            onDelete={(chapter) => {
              setSelectedChapter(chapter as IChapter);
              deleteDialog.onTrue();
            }}
            isLoading={isChapterLoading || isChapterFetching}
            setEditData={setSelectedChapter}
            addChapterDialog={addChapterDialog}
            data={chapterRows}
            actions={actions}
            handleEyeClick={handleEyeClick}
            onViewDocuments={(chapter) => {
              setSelectedChapter(chapter as IChapter);
              viewDocumentDialog.onTrue();
            }}
            subjectId={subjectId}
            standardId={classId}
          />
        </>
      )}

      {navigation.confirmation}
      <BulkChapterForm
        open={bulkChapterDialog.value}
        onClose={handleBulkClose}
        className={classes}
        subject={subject}
        classId={classId}
        subjectId={subjectId}
        existingChapters={chapterResponse || []}
      />

      <ConfirmDialog
        open={deleteDialog.value}
        onClose={() => {
          setSelectedChapter(null);
          deleteDialog.onFalse();
        }}
        title="Delete Chapter"
        icon={<Iconify icon={GlobalIcons.delete} width={24} sx={{ color: 'error.main' }} />}
        content={
          <>
            Are you sure you want to delete chapter{' '}
            <strong>&quot;{selectedChapter?.chapterName}&quot;</strong>?
          </>
        }
        action={
          <LoadingButton
            type="button"
            loading={isDeleteLoading}
            variant="contained"
            color="error"
            size="small"
            onClick={async () => {
              try {
                if (!selectedChapter) return;
                await deleteChapter(selectedChapter.id).unwrap();
                shikshaMitraToast.success({ message: 'Chapter deleted successfully' });
              } catch (error: unknown) {
                shikshaMitraToast.error({
                  message:
                    academicErrorText(error, 'data', 'message') || 'Failed to delete chapter.',
                });
              }
              deleteDialog.onFalse();
              setSelectedChapter(null);
            }}
            startIcon={<Iconify icon={GlobalIcons.delete} width={18} />}
          >
            Delete
          </LoadingButton>
        }
      />

      <CustomDialog
        maxWidth="xs"
        open={viewDocumentDialog.value}
        handleClose={closeDocumentsDialog}
        title={`Documents for ${selectedChapter?.chapterName || 'Chapter'}`}
        titleInfo="Review the saved learning materials and worksheets attached to this chapter."
        hasForm={false}
        guardUnsavedChanges={false}
      >
        <DialogScrollContent>
          <ChapterDocuments chapter={selectedChapter} />
        </DialogScrollContent>
      </CustomDialog>
    </Box>
  );
};

export default Subjects;
