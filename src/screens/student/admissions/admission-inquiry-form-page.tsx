'use client';

import type { ReactNode, FormEvent } from 'react';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect } from 'react';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { studentPaths } from 'src/constants/student-menu';
import { useRouter, useSearchParams } from 'next/navigation';
import { LoadingButton } from 'src/components/loading-button';
import { FormBusyRegion } from 'src/components/form-busy-region';
import ShakingTextField from 'src/components/shaking-text-field';
import { StudentFeedback } from 'src/components/student-feedback';
import { skeletonReducedMotionSx } from 'src/theme/styles/skeleton';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { FormSectionCard, FormFieldSpacing } from 'src/components/form-section-card';
import { studentAcademicFilterParams } from 'src/utils/student-academic-filter-query';
import {
  Box,
  Paper,
  Stack,
  Button,
  Skeleton,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';

import AdmissionRuntimeField from './admission-runtime-field';
import { useAdmissionInquiryAge } from './use-admission-inquiry-age';
import { useAdmissionCloseGuard } from './use-admission-close-guard';
import { isAdmissionRuleVisible } from './admission-visibility-rules';
import { useAdmissionFormLanguage } from './use-admission-form-language';
import { useAdmissionInquiryDialog } from './use-admission-inquiry-dialog';
import { AdmissionSectionFields } from './components/admission-section-fields';
import { getDependentAdmissionFieldCodes } from './admission-field-dependencies';
import { AdmissionInquiryDuplicateMatches } from './admission-inquiry-duplicate-matches';
import { useAdmissionAddressSync, isAdmissionCopiedAddressField } from './admission-address-sync';
import { localizeAdmissionSection, getAdmissionLanguageLabel } from './form-dialog/form-languages';
import {
  inquirySectionTooltip,
  admissionInterestTooltip,
  isAdmissionInquiryBirthDateField,
  getAdmissionInquiryPreferredClassError,
} from './admission-inquiry-model';

export default function AdmissionInquiryFormPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnUrl = searchParams.toString()
    ? `${studentPaths.enrollment.inquiries}?${searchParams.toString()}`
    : studentPaths.enrollment.inquiries;
  const [createdDestination, setCreatedDestination] = useState<string | null>(null);
  const navigatedDestination = useRef<string | null>(null);
  const controller = useAdmissionInquiryDialog((scope) => {
    const query = studentAcademicFilterParams({
      board: scope.boardId,
      medium: scope.mediumId,
      class: scope.standardId,
    });
    setCreatedDestination(`${studentPaths.enrollment.inquiries}?${query}`);
  });
  const saved = Boolean(createdDestination);
  const { formik } = controller;
  useAdmissionAddressSync(
    controller.sections,
    formik.values.fields,
    (changes) => {
      formik.setValues((current) => ({ ...current, fields: { ...current.fields, ...changes } }));
    },
    controller.busy || saved
  );
  const ageFeedback = useAdmissionInquiryAge({
    sections: controller.sections,
    values: formik.values.fields,
    context: controller.ageContext,
    enabled: !controller.formLoading && !controller.runtimeError,
  });
  const { language, supportedLanguages, setLanguage } = useAdmissionFormLanguage(
    controller.form,
    formik.values.offeringId
  );
  const formRef = useRef<HTMLFormElement>(null);
  const lastFocusedSubmit = useRef(0);
  const lastPreferredClassToast = useRef('');
  const [interestExpanded, setInterestExpanded] = useState(true);
  const guard = useAdmissionCloseGuard(!saved && formik.dirty, controller.busy, true, {
    push: router.push,
  });
  useEffect(() => {
    if (
      createdDestination &&
      !controller.busy &&
      navigatedDestination.current !== createdDestination
    ) {
      navigatedDestination.current = createdDestination;
      router.replace(createdDestination);
    }
  }, [createdDestination, controller.busy, router]);
  const handleCancel = () => {
    if (createdDestination) router.replace(createdDestination);
    else guard.requestNavigation(() => router.push(returnUrl));
  };
  const fieldErrors = formik.errors.fields as Record<string, string> | undefined;
  const touchedFields = formik.touched.fields as Record<string, boolean> | undefined;
  const validationMessages = collectValidationMessages(formik.errors);
  const hasInterestErrors = [
    'admissionCycleId',
    'boardId',
    'mediumId',
    'standardId',
    'offeringId',
  ].some((key) => Boolean(formik.errors[key as keyof typeof formik.errors]));
  useEffect(() => {
    if (formik.submitCount && hasInterestErrors) setInterestExpanded(true);
  }, [formik.submitCount, hasInterestErrors]);
  const preferredClassError = getAdmissionInquiryPreferredClassError(
    formik.values,
    controller.fields,
    controller.selectedOffering
  );
  const notifyPreferredClassError = () => {
    if (!preferredClassError) return;
    const key = `${formik.values.offeringId}:${formik.values.fields[preferredClassError.fieldCode]}`;
    if (lastPreferredClassToast.current === key) return;
    lastPreferredClassToast.current = key;
    shikshaMitraToast.warning({ message: preferredClassError.message });
  };
  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (saved) {
      event.preventDefault();
      return;
    }
    ageFeedback.notify();
    notifyPreferredClassError();
    formik.handleSubmit(event);
  };
  useEffect(() => {
    if (
      controller.busy ||
      formik.isValidating ||
      !formik.submitCount ||
      !validationMessages.length ||
      lastFocusedSubmit.current === formik.submitCount
    )
      return;
    if (hasInterestErrors && !interestExpanded) return;
    const invalidField = formRef.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"]:not(:disabled):not([aria-disabled="true"]):not([aria-hidden="true"]):not([type="hidden"])'
    );
    if (!invalidField) return;
    invalidField.focus();
    if (document.activeElement !== invalidField) return;
    lastFocusedSubmit.current = formik.submitCount;
    invalidField.scrollIntoView?.({ block: 'center' });
  }, [
    controller.busy,
    formik.isValidating,
    formik.submitCount,
    validationMessages,
    hasInterestErrors,
    interestExpanded,
  ]);
  const hierarchySelected = Boolean(
    formik.values.boardId && formik.values.mediumId && formik.values.standardId
  );
  const offeringLookupPending = hierarchySelected && controller.offeringsLoading;
  const hasOfferingOptions =
    hierarchySelected &&
    !controller.offeringsLoading &&
    !controller.offeringsError &&
    controller.offerings.length > 0;

  const changeHierarchy = (field: 'boardId' | 'mediumId' | 'standardId', value: string) => {
    formik.setFieldValue(field, value);
    formik.setFieldValue('offeringId', '');
    formik.setFieldValue('fields', {});
    if (field === 'boardId') {
      formik.setFieldValue('mediumId', '');
      formik.setFieldValue('standardId', '');
    }
    if (field === 'mediumId') formik.setFieldValue('standardId', '');
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, height: 1, minHeight: 0 }}>
      <CustomBreadcrumbs
        heading="Inquiry"
        description="Choose an offering and enter the family’s details to create an inquiry."
        isBack
        onBack={handleCancel}
        links={[
          { name: 'Student', href: studentPaths.dashboard },
          { name: 'Admissions', href: studentPaths.enrollment.root },
          { name: 'Inquiries', href: studentPaths.enrollment.inquiries },
          { name: 'Inquiry' },
        ]}
      />
      <Paper
        ref={formRef}
        component="form"
        elevation={0}
        noValidate
        onSubmit={handleFormSubmit}
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          borderRadius: 2,
          bgcolor: 'background.paper',
        }}
      >
        <FormFieldSpacing
          role="region"
          aria-label="Inquiry Form Fields"
          sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: { xs: 1.5, sm: 2 } }}
        >
          <FormBusyRegion
            busy={controller.busy || saved}
            label={saved ? 'Inquiry created' : 'Saving Inquiry…'}
            showOverlay={!saved}
            showLabel={false}
          >
            <Stack spacing={2}>
              {controller.offeringsError && !hierarchySelected && (
                <StudentFeedback
                  notificationKey="STU-0076"
                  presentation="toast"
                  severity="error"
                  toastAction={
                    <Button
                      color="inherit"
                      size="small"
                      startIcon={<Iconify icon="mdi:refresh" />}
                      onClick={controller.retryOfferings}
                    >
                      Retry
                    </Button>
                  }
                >
                  Open admission offerings could not be loaded.
                </StudentFeedback>
              )}
              {!controller.offeringsLoading &&
                !controller.offeringsError &&
                controller.boards.length === 0 && (
                  <StudentFeedback
                    notificationKey="STU-0077"
                    presentation="persistent"
                    severity="warning"
                  >
                    No open, ready admission offering is available. Configure and activate an
                    offering in Admission Offering settings before creating an inquiry.
                  </StudentFeedback>
                )}

              {controller.academicError && (
                <StudentFeedback
                  notificationKey="STU-0078"
                  presentation="toast"
                  severity="error"
                  toastAction={<Button onClick={controller.retryAcademic}>Retry</Button>}
                >
                  Academic choices could not be loaded.
                </StudentFeedback>
              )}
              <InquiryFormSection
                title="Admission Interest"
                columns={
                  !controller.academicLoading && (offeringLookupPending || hasOfferingOptions)
                    ? 5
                    : 4
                }
                descriptionTooltip={admissionInterestTooltip}
                icon={GlobalIcons.admissionInterest}
                expanded={interestExpanded}
                onExpandedChange={setInterestExpanded}
                loadingLabel={controller.academicLoading ? 'Loading Admission Interest' : undefined}
              >
                <ShakingTextField
                  error={Boolean(formik.touched.admissionCycleId && formik.errors.admissionCycleId)}
                >
                  <TextField
                    select
                    required
                    fullWidth
                    size="small"
                    label="Admission Period"
                    value={formik.values.admissionCycleId ?? ''}
                    disabled={controller.busy || controller.academicLoading}
                    error={Boolean(
                      formik.touched.admissionCycleId && formik.errors.admissionCycleId
                    )}
                    helperText={formik.touched.admissionCycleId && formik.errors.admissionCycleId}
                    onChange={(event) =>
                      formik.setValues((current) => ({
                        ...current,
                        admissionCycleId: event.target.value,
                        boardId: '',
                        mediumId: '',
                        standardId: '',
                        offeringId: '',
                        fields: {},
                      }))
                    }
                  >
                    {controller.periods.map((period) => (
                      <MenuItem key={period.id} value={period.id}>
                        {period.name}
                      </MenuItem>
                    ))}
                  </TextField>
                </ShakingTextField>
                <ShakingTextField error={Boolean(formik.touched.boardId && formik.errors.boardId)}>
                  <TextField
                    select
                    fullWidth
                    required
                    size="small"
                    label="Board"
                    name="boardId"
                    value={formik.values.boardId}
                    disabled={
                      !formik.values.admissionCycleId ||
                      controller.busy ||
                      controller.academicLoading ||
                      controller.academicError ||
                      (!hierarchySelected && controller.offeringsError)
                    }
                    error={Boolean(formik.touched.boardId && formik.errors.boardId)}
                    helperText={formik.touched.boardId && formik.errors.boardId}
                    onBlur={formik.handleBlur}
                    onChange={(event) => changeHierarchy('boardId', event.target.value)}
                  >
                    {controller.boards.map((board) => (
                      <MenuItem key={board.id} value={board.id}>
                        {board.name}
                      </MenuItem>
                    ))}
                  </TextField>
                </ShakingTextField>

                <ShakingTextField
                  error={Boolean(formik.touched.mediumId && formik.errors.mediumId)}
                >
                  <TextField
                    select
                    fullWidth
                    required
                    size="small"
                    label="Medium"
                    name="mediumId"
                    value={formik.values.mediumId}
                    disabled={
                      !formik.values.boardId || controller.busy || controller.academicLoading
                    }
                    error={Boolean(formik.touched.mediumId && formik.errors.mediumId)}
                    helperText={formik.touched.mediumId && formik.errors.mediumId}
                    onBlur={formik.handleBlur}
                    onChange={(event) => changeHierarchy('mediumId', event.target.value)}
                  >
                    {controller.mediums.map((medium) => (
                      <MenuItem key={medium.id} value={medium.id}>
                        {medium.name}
                      </MenuItem>
                    ))}
                  </TextField>
                </ShakingTextField>

                <ShakingTextField
                  error={Boolean(formik.touched.standardId && formik.errors.standardId)}
                >
                  <TextField
                    select
                    fullWidth
                    required
                    size="small"
                    label="Class"
                    name="standardId"
                    value={formik.values.standardId}
                    disabled={
                      !formik.values.mediumId || controller.busy || controller.academicLoading
                    }
                    error={Boolean(formik.touched.standardId && formik.errors.standardId)}
                    helperText={formik.touched.standardId && formik.errors.standardId}
                    onBlur={formik.handleBlur}
                    onChange={(event) => changeHierarchy('standardId', event.target.value)}
                  >
                    {controller.standards.map((standard) => (
                      <MenuItem key={standard.id} value={standard.id}>
                        {standard.name}
                      </MenuItem>
                    ))}
                  </TextField>
                </ShakingTextField>

                {offeringLookupPending && (
                  <Box
                    role="status"
                    aria-label="Loading Admission Offerings"
                    aria-busy
                    sx={{ ...skeletonReducedMotionSx, mb: 1.5 }}
                  >
                    <Skeleton variant="rounded" height={40} />
                  </Box>
                )}
                {hasOfferingOptions && (
                  <ShakingTextField
                    error={Boolean(formik.touched.offeringId && formik.errors.offeringId)}
                  >
                    <TextField
                      select
                      fullWidth
                      required
                      size="small"
                      label="Offering"
                      name="offeringId"
                      value={formik.values.offeringId}
                      disabled={controller.busy}
                      error={Boolean(formik.touched.offeringId && formik.errors.offeringId)}
                      helperText={formik.touched.offeringId && formik.errors.offeringId}
                      onBlur={formik.handleBlur}
                      onChange={(event) => {
                        formik.setFieldValue('offeringId', event.target.value);
                        formik.setFieldValue('fields', {});
                      }}
                    >
                      {controller.offerings.map((offering) => (
                        <MenuItem key={offering.id} value={offering.id}>
                          {[offering.name || offering.code, offering.campusName]
                            .filter(Boolean)
                            .join(' · ')}
                        </MenuItem>
                      ))}
                    </TextField>
                  </ShakingTextField>
                )}
                {!controller.runtimeLoading &&
                  !controller.runtimeError &&
                  controller.form &&
                  supportedLanguages.length > 1 && (
                    <CustomSelect
                      size="small"
                      label="Form Language"
                      value={language}
                      options={supportedLanguages.map((code) => ({
                        value: code,
                        label: getAdmissionLanguageLabel(code),
                      }))}
                      onChange={(value) => setLanguage(String(value))}
                      disabled={controller.busy || controller.formLoading}
                      fullWidth
                    />
                  )}
                {hierarchySelected &&
                  !controller.offeringsLoading &&
                  !controller.offeringsError &&
                  controller.offerings.length === 0 &&
                  controller.noOfferingReason && (
                    <StudentFeedback
                      notificationKey="STU-0079"
                      presentation="toast"
                      severity="warning"
                    >
                      {controller.noOfferingReason}
                    </StudentFeedback>
                  )}
                {hierarchySelected && !controller.offeringsLoading && controller.offeringsError && (
                  <StudentFeedback
                    notificationKey="STU-INQUIRY-CLASS-LOOKUP"
                    presentation="toast"
                    severity="error"
                  >
                    Admission availability could not be checked. Please try again.
                  </StudentFeedback>
                )}
                {formik.values.offeringId &&
                  !controller.offeringsLoading &&
                  !controller.offeringsError &&
                  !controller.runtimeLoading &&
                  !controller.runtimeError &&
                  !controller.canCreateInquiry && (
                    <StudentFeedback
                      notificationKey="STU-0080"
                      presentation="persistent"
                      severity="warning"
                      sx={{ gridColumn: '1 / -1' }}
                    >
                      {controller.unavailableReason ||
                        'Admission Is Not Open for the Selected Class.'}
                    </StudentFeedback>
                  )}
              </InquiryFormSection>

              {controller.runtimeLoading && !controller.offeringsLoading && (
                <InquiryFormSection
                  title="Inquiry Form"
                  description="Loading fields for the selected offering."
                >
                  {Array.from({ length: 6 }, (_, index) => (
                    <Skeleton key={index} variant="rounded" height={48} />
                  ))}
                </InquiryFormSection>
              )}
              {controller.runtimeError && (
                <StudentFeedback
                  notificationKey="STU-0082"
                  presentation="toast"
                  severity="error"
                  toastAction={
                    <Button size="small" onClick={controller.retryRuntime}>
                      Retry
                    </Button>
                  }
                >
                  The inquiry form for this offering could not be loaded. Try again.
                </StudentFeedback>
              )}
              {controller.sections
                .map((section) => localizeAdmissionSection(section, language))
                .filter((section) =>
                  isAdmissionRuleVisible(section.visibilityRuleJson, formik.values.fields)
                )
                .map((section) => (
                  <FormSectionCard
                    key={section.id}
                    title={section.name}
                    icon={GlobalIcons.admissionStudent}
                    descriptionTooltip={inquirySectionTooltip(section.name)}
                  >
                    <AdmissionSectionFields
                      columns={2}
                      spacing={2}
                      fullWidthFieldTypes={[1, 11, 12]}
                      fields={section.fields.filter((field) =>
                        isAdmissionRuleVisible(field.visibilityRuleJson, formik.values.fields)
                      )}
                      renderField={(field) => (
                        <AdmissionRuntimeField
                          academicMediumId={formik.values.mediumId}
                          onBusyChange={(busy) => controller.onPhotoReading(field.code, busy)}
                          field={ageFeedback.withAgeHelp(field)}
                          value={formik.values.fields[field.code] ?? ''}
                          disabled={
                            controller.busy ||
                            controller.formLoading ||
                            field.readOnly ||
                            isAdmissionCopiedAddressField(
                              field,
                              controller.sections,
                              formik.values.fields
                            )
                          }
                          error={
                            formik.submitCount > 0 || touchedFields?.[field.code]
                              ? fieldErrors?.[field.code] &&
                                (field.translations?.[language]?.validationMessage ||
                                  fieldErrors[field.code])
                              : undefined
                          }
                          formValues={formik.values.fields}
                          onBlur={() => {
                            if (isAdmissionInquiryBirthDateField(field)) ageFeedback.notify();
                            formik.setTouched({
                              ...formik.touched,
                              fields: { ...touchedFields, [field.code]: true },
                            });
                            if (preferredClassError?.fieldCode === field.code) {
                              notifyPreferredClassError();
                            }
                          }}
                          onChange={(value) => {
                            if (controller.changePrimaryContactField?.(field, value)) return;
                            if (preferredClassError?.fieldCode === field.code) {
                              lastPreferredClassToast.current = '';
                            }
                            formik.setValues((current) => ({
                              ...current,
                              fields: {
                                ...current.fields,
                                [field.code]: value,
                                ...Object.fromEntries(
                                  getDependentAdmissionFieldCodes(
                                    controller.sections.flatMap((item) => item.fields),
                                    field.code
                                  ).map((code) => [code, ''])
                                ),
                              },
                            }));
                          }}
                        />
                      )}
                    />
                  </FormSectionCard>
                ))}

              <AdmissionInquiryDuplicateMatches
                matches={controller.matches}
                applicantName={controller.currentApplicantName}
                applicantDateOfBirth={controller.currentApplicantDateOfBirth}
                admissionCycleId={controller.currentAdmissionCycleId}
                parentRelationship={controller.currentParentRelationship}
                presentation="dialog"
                reviewKey={formik.submitCount}
                guardianPhone={controller.currentGuardianPhone}
                guardianEmail={controller.currentGuardianEmail}
                busy={controller.busy}
                onUseExisting={controller.useExistingFamily}
              />
              {controller.requestError && (
                <StudentFeedback notificationKey="STU-0083" presentation="inline" severity="error">
                  {controller.requestError}
                </StudentFeedback>
              )}
            </Stack>
          </FormBusyRegion>
        </FormFieldSpacing>

        <Stack
          component="footer"
          aria-label="Inquiry Form Actions"
          direction="row"
          justifyContent="flex-end"
          spacing={1}
          sx={{
            flexShrink: 0,
            p: 2,
            borderTop: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
          }}
        >
          <Button
            size="small"
            variant="outlined"
            disabled={controller.busy}
            startIcon={<Iconify icon={saved ? 'mdi:arrow-left' : 'mdi:close'} />}
            onClick={handleCancel}
          >
            {saved ? 'Back to Inquiries' : 'Cancel'}
          </Button>
          {!saved && (
            <LoadingButton
              type="submit"
              size="small"
              variant="contained"
              disabled={
                controller.busy ||
                !controller.canCreateInquiry ||
                controller.academicError ||
                controller.formLoading ||
                controller.workflowLoading ||
                controller.runtimeLoading ||
                controller.runtimeError ||
                controller.offeringsLoading ||
                controller.offeringsError
              }
              loading={controller.busy}
              startIcon={<Iconify icon="mdi:account-plus-outline" />}
            >
              Create Inquiry
            </LoadingButton>
          )}
        </Stack>
      </Paper>
      {controller.primaryContactConfirmation}
      {guard.confirmation}
    </Box>
  );
}

function InquiryFormSection({
  title,
  icon = GlobalIcons.admissionDetails,
  description,
  descriptionTooltip = description,
  columns = 2,
  expanded,
  onExpandedChange,
  loadingLabel,
  children,
}: {
  title: string;
  icon?: string;
  description?: string;
  descriptionTooltip?: string;
  columns?: 2 | 4 | 5;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  loadingLabel?: string;
  children: ReactNode;
}) {
  return (
    <FormSectionCard
      title={title}
      icon={icon}
      descriptionTooltip={descriptionTooltip}
      collapsible={!loadingLabel && Boolean(onExpandedChange)}
      expanded={loadingLabel ? true : expanded}
      onExpandedChange={loadingLabel ? undefined : onExpandedChange}
      contentSx={columns === 5 ? { containerType: 'inline-size' } : undefined}
    >
      {description && (
        <Typography variant="body2" color="text.secondary">
          {description}
        </Typography>
      )}
      <Box
        role={loadingLabel ? 'status' : undefined}
        aria-label={loadingLabel}
        aria-busy={loadingLabel ? true : undefined}
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            sm: 'repeat(2, minmax(0, 1fr))',
            lg: `repeat(${columns === 5 ? 2 : columns}, minmax(0, 1fr))`,
          },
          ...(columns === 5 && {
            '@container (min-width: 960px)': { gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' },
          }),
          gap: 2,
          alignItems: 'start',
        }}
      >
        {loadingLabel
          ? Array.from({ length: columns }, (_, index) => (
              <Skeleton
                key={index}
                sx={{ ...skeletonReducedMotionSx, mb: 1.5 }}
                variant="rounded"
                height={40}
              />
            ))
          : children}
      </Box>
    </FormSectionCard>
  );
}

function collectValidationMessages(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (!value || typeof value !== 'object') return [];
  return [...new Set(Object.values(value).flatMap(collectValidationMessages))];
}
