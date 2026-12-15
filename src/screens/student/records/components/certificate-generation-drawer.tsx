import type { RootState } from 'src/redux/store';
import type { StudentDirectoryItem } from 'src/redux/student/records/student-records-types';

import dayjs from 'dayjs';
import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useId, useState, useEffect } from 'react';
import { Scrollbar } from 'src/components/scrollbar';
import CustomSelect from 'src/components/custom-select';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { hasGrantedPermission } from 'src/utils/permissions';
import ShakingTextField from 'src/components/shaking-text-field';
import { formatStudentName } from 'src/utils/format-student-name';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import PdfZoomControls from 'src/components/preview-document/pdf-preview/zoom-controls';
import { useGetCertificateDesignOptionsQuery } from 'src/redux/student/records/student-certificate-design-api';
import {
  Box,
  Stack,
  Radio,
  Button,
  Switch,
  Divider,
  Skeleton,
  TextField,
  RadioGroup,
  Typography,
  FormControlLabel,
} from '@mui/material';

import CertificateExitCaseSelect from './certificate-exit-case-select';
import { useCertificateGeneration } from './use-certificate-generation';
import CertificateDocumentPreview from './certificate-document-preview';
import StudentIdentityCard from '../../components/student-identity-card';
import { certificateRequest, certificateChoices } from './certificate-flow';
import { useStudentDrawerExit } from '../../components/use-student-drawer-exit';
import StudentAssignmentDrawer from '../../onboarding/student-setup/student-assignment-drawer';

import type { CertificateFormValues } from './certificate-flow';

export type CertificateGenerationDrawerProps = {
  students: StudentDirectoryItem[];
  academicYearId: string;
  onClose: () => void;
};

const standardTemplateId = 'standard';
const formerStatusLabels: Partial<Record<string, string>> = {
  '7': 'Inactive',
  inactive: 'Inactive',
  '8': 'Left',
  left: 'Left',
};

export default function CertificateGenerationDrawer({
  students,
  academicYearId,
  onClose,
}: CertificateGenerationDrawerProps) {
  const exit = useStudentDrawerExit();
  const router = useRouter();
  const formId = useId();
  const brandingHelpId = useId();
  const [choice, setChoice] = useState<(typeof certificateChoices)[number] | null>(null);
  const [templateId, setTemplateId] = useState<string>();
  const [focusedId, setFocusedId] = useState(students[0]?.studentId ?? '');
  const [zoomPercent, setZoomPercent] = useState(100);
  const year = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canIssue =
    hasGrantedPermission(permissions, 'Students.Records.Certificates.View') &&
    hasGrantedPermission(permissions, 'Students.Records.Certificates.Add');
  const validStudents =
    students.length > 0 &&
    students.length <= 100 &&
    new Set(students.map((item) => item.studentId)).size === students.length &&
    students.every(
      (item) =>
        item.studentId &&
        !item.maskedFields.includes('Identity') &&
        (!item.academicYearId || item.academicYearId === academicYearId)
    );
  const yearChanged = !academicYearId || year !== academicYearId;
  const allowed = canIssue && validStudents && !yearChanged;
  const templates = useGetCertificateDesignOptionsQuery(choice?.type ?? 1, {
    skip: !choice || !allowed,
    refetchOnMountOrArgChange: true,
  });
  const options = templates.currentData;
  const defaultId = options?.find((item) => item.isDefault)?.revisionId;
  const activeTemplateId = templateId ?? defaultId ?? standardTemplateId;
  const revisionId = activeTemplateId === standardTemplateId ? undefined : activeTemplateId;
  const unavailableTemplate = !!(
    revisionId && options?.every((item) => item.revisionId !== revisionId)
  );
  const waitingForTemplates = !!(
    choice &&
    allowed &&
    ((!options && !templates.isError) || (templateId === undefined && templates.isFetching))
  );
  useEffect(() => {
    if (templateId === undefined && options && !templates.isFetching)
      setTemplateId(defaultId ?? standardTemplateId);
  }, [templateId, options, defaultId, templates.isFetching]);
  const form = useFormik<CertificateFormValues>({
    initialValues: {
      issueDate: dayjs().format(),
      reason: '',
      particulars: '',
      exitCases: {},
      showSchoolBranding: true,
    },
    validationSchema: Yup.object({
      issueDate: Yup.string()
        .required('Choose an issue date.')
        .test('valid-date', 'Choose a valid issue date.', (value) => dayjs(value).isValid()),
      reason: Yup.string().max(4000, 'Use no more than 4000 characters.'),
      particulars: Yup.string().max(4000, 'Use no more than 4000 characters.'),
      exitCases: Yup.object().test(
        'exit-cases',
        'Choose an exit case for every selected student.',
        (value) =>
          choice?.type !== 3 ||
          students.every((item) => !!(value as Record<string, string>)?.[item.studentId])
      ),
    }),
    onSubmit: async () => {
      if (allowed && canGenerate && (await flow.generate())) exit.closeAfterExit(onClose);
    },
  });
  const requests = choice
    ? students.map((item) =>
        certificateRequest(item.studentId, choice.type, form.values, academicYearId, revisionId)
      )
    : [];
  const issueDay = dayjs(form.values.issueDate);
  const validIssueDate = issueDay.isValid();
  const flow = useCertificateGeneration(requests, focusedId, allowed && validIssueDate, {
    pausePreview: waitingForTemplates || unavailableTemplate,
  });
  const canGenerate =
    flow.attempted ||
    (!waitingForTemplates && !unavailableTemplate && !!flow.preview && !flow.previewFailed);
  const guard = useUnsavedNavigation(
    !flow.complete && !exit.closing && (form.dirty || flow.attempted),
    {
      push: router.push,
      blockNavigation: flow.busy,
      guardContextChanges: true,
      description: flow.attempted
        ? 'A generation attempt may have saved certificates. Retry this request or review student history before starting another. Closing does not remove issued certificates.'
        : undefined,
    }
  );
  const close = () => guard.requestNavigation(() => exit.closeAfterExit(onClose));
  const locked = form.isSubmitting || flow.busy || flow.attempted || !allowed;
  const title = choice ? `Generate ${choice.label} Certificate` : 'Generate Certificate';
  const nameOf = (item: StudentDirectoryItem) =>
    item.maskedFields.includes('Identity')
      ? 'Restricted identity'
      : formatStudentName(item.firstName, item.middleName, item.lastName) || 'Student';
  const focusedStudent = students.find((item) => item.studentId === focusedId) ?? students[0];
  const showStudentIdentity = focusedStudent && !focusedStudent.maskedFields.includes('Identity');
  const batch = students.length > 1;
  const status = String(focusedStudent?.status).toLowerCase();
  const active = ['6', 'active', 'enrolled'].includes(status);
  const statusLabel = showStudentIdentity
    ? active
      ? 'Student active'
      : formerStatusLabels[status]
    : undefined;
  const classDivision = [focusedStudent?.standardName, focusedStudent?.divisionName]
    .filter(Boolean)
    .join(' / ');
  const design = flow.preview?.template.design;
  const identity = flow.preview?.template.schoolIdentity;
  const missingBranding =
    flow.preview &&
    (design
      ? !identity?.bannerAssetId && !identity?.logoAssetId
      : !flow.preview.branding?.bannerDataUrl && !flow.preview.branding?.logoDataUrl);
  const brandingHelp = !form.values.showSchoolBranding
    ? 'School logo and banner are hidden in the preview and PDF.'
    : design?.brandingMode === 'none'
      ? 'This template uses a text-only letterhead.'
      : missingBranding
        ? 'No school logo or banner is configured for this certificate.'
        : 'Uses Institute Setup branding for this certificate’s preview and PDF.';
  return (
    <>
      <StudentAssignmentDrawer
        open={!exit.closing}
        onExited={exit.onExited}
        expanded
        contentLayout="split"
        title={title}
        titleInfo="Choose a certificate type, review its details, then generate and download for the selected students. Student and academic selections are retained."
        busy={flow.busy}
        onClose={close}
        actions={
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            justifyContent="flex-end"
            flexWrap="wrap"
            sx={{ px: { xs: 1, sm: 1.5 }, py: 1.25 }}
          >
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              disabled={flow.busy}
              startIcon={<Iconify icon={GlobalIcons.cancel} />}
              onClick={close}
            >
              Cancel
            </Button>
            {choice && !flow.attempted && (
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                disabled={flow.busy || form.isSubmitting}
                startIcon={<Iconify icon={GlobalIcons.back} />}
                onClick={() => {
                  setChoice(null);
                  setTemplateId(undefined);
                  setZoomPercent(100);
                }}
              >
                Back
              </Button>
            )}
            {choice && (
              <Button
                size="small"
                variant="contained"
                color="inherit"
                type="submit"
                form={formId}
                loading={flow.busy}
                disabled={
                  flow.busy || form.isSubmitting || !allowed || !canGenerate || flow.complete
                }
                startIcon={<Iconify icon={GlobalIcons.download} />}
              >
                {flow.downloadFailed
                  ? 'Retry download'
                  : flow.attempted
                    ? 'Retry remaining certificates'
                    : 'Generate & download'}
              </Button>
            )}
          </Stack>
        }
      >
        <Stack spacing={1} sx={{ height: { lg: 1 }, minHeight: 0 }}>
          {yearChanged && (
            <Typography role="alert" variant="body2" color="warning.main">
              The academic year changed. Close this drawer and select students again.
            </Typography>
          )}
          {!canIssue && (
            <Typography role="alert" variant="body2">
              You do not have permission to issue certificates.
            </Typography>
          )}
          {!validStudents && (
            <Typography role="alert" variant="body2">
              Select between 1 and 100 students with available identity details in the selected
              academic year.
            </Typography>
          )}
          {flow.busy && (
            <Typography role="status" variant="body2">
              {flow.progress || 'Downloading certificate…'}
            </Typography>
          )}
          {flow.failure && (
            <Typography role="alert" variant="body2" color="warning.main">
              {flow.failure}
            </Typography>
          )}
          <Box
            component="form"
            id={formId}
            onSubmit={(event) => {
              if (choice?.type === 3) {
                const firstMissingCase = students.find(
                  (student) => !form.values.exitCases[student.studentId]
                );
                if (firstMissingCase) setFocusedId(firstMissingCase.studentId);
              }
              form.handleSubmit(event);
            }}
            noValidate
            sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}
          >
            <Stack spacing={2} sx={{ flex: 1, minHeight: 0 }}>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: 'minmax(0, 1fr)',
                    lg: 'minmax(0, 2fr) minmax(0, 3fr)',
                  },
                  gap: 1,
                  alignItems: { xs: 'start', lg: 'stretch' },
                  gridTemplateRows: { lg: 'minmax(0, 1fr)' },
                  flex: 1,
                  minHeight: 0,
                }}
              >
                <Scrollbar
                  ariaLabel="Certificate controls"
                  sx={{
                    minWidth: 0,
                    height: { lg: 1 },
                  }}
                  slotProps={{
                    content: { '& > * + *': { mt: 1 } },
                    contentWrapper: { overscrollBehaviorY: { lg: 'contain' } },
                  }}
                >
                  {focusedStudent && (
                    <StudentIdentityCard
                      ariaLabel="Selected certificate student"
                      name={nameOf(focusedStudent)}
                      studentId={showStudentIdentity ? focusedStudent.studentId : undefined}
                      hasPhoto={showStudentIdentity && focusedStudent.hasPhoto}
                      avatarFallback={showStudentIdentity ? undefined : '—'}
                      metadata={
                        showStudentIdentity
                          ? [focusedStudent.grNumber || focusedStudent.grNo, classDivision]
                              .filter((value) => value != null && value !== '')
                              .join(' · ')
                          : undefined
                      }
                      actions={
                        (statusLabel || batch) && (
                          <>
                            {statusLabel && (
                              <Label color={active ? 'success' : 'default'}>{statusLabel}</Label>
                            )}
                            {batch && (
                              <Typography variant="caption" color="text.secondary">
                                {students.length} students selected
                              </Typography>
                            )}
                          </>
                        )
                      }
                    />
                  )}
                  {choice && batch && (
                    <CustomSelect
                      size="small"
                      label="Student preview"
                      value={focusedId}
                      options={students.map((item) => ({
                        id: item.studentId,
                        name: nameOf(item),
                      }))}
                      valueKey="id"
                      labelKey="name"
                      disabled={flow.busy || form.isSubmitting}
                      onChange={(id) => setFocusedId(String(id))}
                      formControlProps={{ fullWidth: true }}
                    />
                  )}
                  <FormSectionCard
                    title="Certificate Type"
                    icon={GlobalIcons.documentIcon}
                    descriptionTooltip="Choose a type to review the required details and preview."
                  >
                    <RadioGroup
                      aria-label="Certificate Type"
                      name="certificateType"
                      value={choice?.type ?? ''}
                      onChange={(_, value) => {
                        const nextChoice = certificateChoices.find(
                          (item) => String(item.type) === value
                        );
                        if (locked || !nextChoice || nextChoice === choice) return;
                        form.setValues(
                          (values) => ({ ...values, particulars: '', exitCases: {} }),
                          false
                        );
                        form.setFieldTouched('particulars', false, false);
                        form.setFieldError('particulars', undefined);
                        form.setFieldError('exitCases', undefined);
                        setTemplateId(undefined);
                        setChoice(nextChoice);
                      }}
                      sx={{ gap: 1 }}
                    >
                      {certificateChoices.map((item) => (
                        <FormControlLabel
                          key={item.type}
                          value={item.type}
                          labelPlacement="start"
                          disabled={locked}
                          control={<Radio size="small" />}
                          label={
                            <Stack
                              component="span"
                              direction="row"
                              spacing={1.5}
                              alignItems="center"
                            >
                              <Iconify
                                icon={item.icon}
                                sx={{ color: 'text.secondary', flexShrink: 0 }}
                              />
                              <Stack component="span">
                                <Typography component="span" variant="subtitle2">
                                  {item.label}
                                </Typography>
                                <Typography
                                  component="span"
                                  variant="caption"
                                  color="text.secondary"
                                >
                                  {item.description}
                                </Typography>
                              </Stack>
                            </Stack>
                          }
                          sx={{
                            m: 0,
                            pl: 1.5,
                            pr: 0.5,
                            py: 0.5,
                            justifyContent: 'space-between',
                            border: 1,
                            borderColor: choice === item ? 'primary.main' : 'divider',
                            bgcolor: choice === item ? 'action.selected' : 'transparent',
                            borderRadius: 1,
                          }}
                        />
                      ))}
                    </RadioGroup>
                  </FormSectionCard>
                  {choice && (
                    <FormSectionCard
                      title="Template"
                      icon={GlobalIcons.floors}
                      descriptionTooltip="Choose a published template for this certificate type."
                    >
                      <CustomSelect
                        size="small"
                        label="Certificate template"
                        value={unavailableTemplate ? '' : activeTemplateId}
                        options={[
                          { id: standardTemplateId, name: 'Current standard design' },
                          ...(options ?? []).map((item) => ({
                            id: item.revisionId,
                            name: item.isDefault ? `${item.name} (default)` : item.name,
                          })),
                        ]}
                        valueKey="id"
                        labelKey="name"
                        disabled={locked || waitingForTemplates}
                        onChange={(value) => setTemplateId(String(value))}
                        formControlProps={{ fullWidth: true }}
                      />
                      {waitingForTemplates && (
                        <Skeleton aria-label="Loading certificate templates" />
                      )}
                      {unavailableTemplate && (
                        <Typography variant="caption" color="error.main" role="alert">
                          {flow.attempted
                            ? 'This version is no longer available for new certificates. Check student history before starting a new request.'
                            : 'This version is no longer available. Select another template.'}
                        </Typography>
                      )}
                      {templates.isError && (
                        <Stack direction="row" alignItems="center" gap={1}>
                          <Typography variant="caption" color="text.secondary" role="status">
                            Published templates could not be loaded. The standard design is
                            available.
                          </Typography>
                          <Button
                            type="button"
                            size="small"
                            onClick={() => templates.refetch()}
                            disabled={locked}
                          >
                            Retry
                          </Button>
                        </Stack>
                      )}
                    </FormSectionCard>
                  )}
                  {choice && (
                    <FormSectionCard
                      title="Certificate Details"
                      icon={GlobalIcons.admissionDetails}
                      descriptionTooltip="Student particulars are read from school records. The entered purpose and other text apply to every selected student."
                    >
                      <Stack spacing={2}>
                        <ShakingTextField
                          error={!!form.touched.issueDate && !!form.errors.issueDate}
                        >
                          <DatePicker
                            label="Issue date"
                            value={validIssueDate ? issueDay : null}
                            disabled={locked}
                            onChange={(value) =>
                              form.setFieldValue(
                                'issueDate',
                                value?.isValid() ? value.format() : ''
                              )
                            }
                            slotProps={{
                              textField: {
                                size: 'small',
                                fullWidth: true,
                                required: true,
                                name: 'issueDate',
                                onBlur: form.handleBlur,
                                error: !!form.touched.issueDate && !!form.errors.issueDate,
                                helperText: form.touched.issueDate && form.errors.issueDate,
                              },
                            }}
                          />
                        </ShakingTextField>
                        <TextField
                          size="small"
                          fullWidth
                          name="reason"
                          label="Purpose / reason"
                          multiline
                          minRows={2}
                          disabled={locked}
                          value={form.values.reason}
                          onChange={form.handleChange}
                          onBlur={form.handleBlur}
                          error={!!form.touched.reason && !!form.errors.reason}
                          helperText={form.touched.reason && form.errors.reason}
                        />
                        {(choice.type === 2 || choice.type === 4) && (
                          <TextField
                            size="small"
                            fullWidth
                            name="particulars"
                            label={
                              choice.type === 2 ? 'Conduct assessment' : 'First trial particulars'
                            }
                            multiline
                            minRows={2}
                            disabled={locked}
                            value={form.values.particulars}
                            onChange={form.handleChange}
                            onBlur={form.handleBlur}
                            error={!!form.touched.particulars && !!form.errors.particulars}
                            helperText={
                              (form.touched.particulars && form.errors.particulars) ||
                              'Enter verified information only.'
                            }
                          />
                        )}
                        {batch && (
                          <Typography variant="caption">
                            Entered text applies to all {students.length} selected students.
                          </Typography>
                        )}
                        {choice.type === 3 && (
                          <CertificateExitCaseSelect
                            studentId={focusedId}
                            value={form.values.exitCases[focusedId] ?? ''}
                            canView={hasGrantedPermission(
                              permissions,
                              'Students.Records.Transitions.View'
                            )}
                            disabled={locked}
                            onChange={(id) =>
                              form.setFieldValue('exitCases', {
                                ...form.values.exitCases,
                                [focusedId]: id,
                              })
                            }
                            error={
                              form.submitCount > 0 &&
                              form.errors.exitCases &&
                              !form.values.exitCases[focusedId] &&
                              focusedStudent
                                ? `Choose an eligible exit case for ${nameOf(focusedStudent)}.`
                                : undefined
                            }
                          />
                        )}
                        <Box>
                          <FormControlLabel
                            label="Include school logo / banner"
                            labelPlacement="start"
                            disabled={locked}
                            control={
                              <Switch
                                size="small"
                                checked={form.values.showSchoolBranding}
                                onChange={(_, checked) =>
                                  form.setFieldValue('showSchoolBranding', checked)
                                }
                                slotProps={{
                                  input: { role: 'switch', 'aria-describedby': brandingHelpId },
                                }}
                              />
                            }
                            sx={{ m: 0, width: 1, justifyContent: 'space-between', gap: 1 }}
                          />
                          <Typography
                            id={brandingHelpId}
                            variant="caption"
                            color="text.secondary"
                            display="block"
                          >
                            {brandingHelp}
                          </Typography>
                        </Box>
                      </Stack>
                    </FormSectionCard>
                  )}
                </Scrollbar>
                <FormSectionCard
                  title="Certificate Preview"
                  icon={GlobalIcons.eye}
                  descriptionTooltip="Review this student's certificate before generation. Its final number is assigned when it is issued."
                  contentSpacing={1}
                  sx={{
                    minWidth: 0,
                    minHeight: 0,
                    p: { sm: 1.5 },
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                  contentSx={{ flex: 1, minHeight: 0 }}
                  action={
                    <PdfZoomControls
                      percent={zoomPercent}
                      onChange={setZoomPercent}
                      disabled={!flow.preview || waitingForTemplates}
                    />
                  }
                >
                  <Divider />
                  <Scrollbar
                    ariaLabel="Certificate document preview"
                    sx={{
                      p: 1,
                      bgcolor: 'background.neutral',
                      borderRadius: 1,
                      flex: { xs: '0 0 auto', lg: '1 1 0' },
                    }}
                    slotProps={{
                      contentWrapper: { overscrollBehaviorY: { lg: 'contain' } },
                    }}
                  >
                    {flow.previewLoading || waitingForTemplates ? (
                      <Skeleton
                        role="status"
                        variant="rounded"
                        height={320}
                        aria-label="Preparing certificate preview"
                      />
                    ) : flow.previewFailure ? (
                      <StudentFeedback
                        notificationKey="student-certificate-preview-failed"
                        presentation="toast"
                        severity="error"
                        toastAction={
                          <Button
                            size="small"
                            color="inherit"
                            onClick={() => {
                              if (revisionId) templates.refetch();
                              flow.retryPreview();
                            }}
                            disabled={!allowed}
                          >
                            Retry preview
                          </Button>
                        }
                      >
                        {flow.previewFailure}
                      </StudentFeedback>
                    ) : flow.preview ? (
                      <Box sx={{ width: `${zoomPercent}%`, mx: 'auto' }}>
                        <CertificateDocumentPreview
                          certificate={flow.preview}
                          showPageText={false}
                          zoom={zoomPercent / 100}
                        />
                      </Box>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        {!choice
                          ? 'Choose a certificate type to preview it.'
                          : !validIssueDate
                            ? 'Choose a valid issue date to preview this certificate.'
                            : choice.type === 3 && !form.values.exitCases[focusedId]
                              ? 'Select an eligible exit case to preview this certificate.'
                              : 'Preview is unavailable. Review the certificate details and student eligibility.'}
                      </Typography>
                    )}
                  </Scrollbar>
                </FormSectionCard>
              </Box>
            </Stack>
          </Box>
        </Stack>
      </StudentAssignmentDrawer>
      {guard.confirmation}
    </>
  );
}
