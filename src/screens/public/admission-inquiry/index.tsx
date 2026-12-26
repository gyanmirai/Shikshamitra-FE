'use client';

import type { FormEvent } from 'react';
import type { AdmissionInquirySource } from 'src/redux/student/admissions/admission-inquiries-api';
import type { AdmissionOfferingListItem } from 'src/redux/student/admissions/admission-offerings-api';
import type {
  AdmissionFormField,
  AdmissionFormFieldType,
} from 'src/redux/student/admissions/admission-forms-api';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect, useCallback } from 'react';
import { LoadingButton } from 'src/components/loading-button';
import ShakingTextField from 'src/components/shaking-text-field';
import { AdmissionSectionFields } from 'src/screens/student/admissions/components/admission-section-fields';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard, FormFieldSpacing } from 'src/components/form-section-card';
import AdmissionRuntimeField from 'src/screens/student/admissions/admission-runtime-field';
import { useAdmissionPhotoReads } from 'src/screens/student/admissions/use-admission-photo-reads';
import { isAdmissionRuleVisible } from 'src/screens/student/admissions/admission-visibility-rules';
import { normalizeAdmissionEmailValue } from 'src/screens/student/admissions/admission-email-values';
import { canonicalInquiryBinding } from 'src/screens/student/admissions/admission-inquiry-field-bindings';
import { buildDynamicAdmissionYupSchema } from 'src/screens/student/admissions/admission-form-validation';
import { dependentAdmissionFieldValues } from 'src/screens/student/admissions/admission-field-dependencies';
import { getAdmissionValidationMessage } from 'src/screens/student/admissions/admission-validation-message';
import {
  useAdmissionAddressSync,
  isAdmissionCopiedAddressField,
} from 'src/screens/student/admissions/admission-address-sync';
import {
  Box,
  Card,
  Stack,
  Button,
  Checkbox,
  MenuItem,
  TextField,
  Typography,
  Skeleton,
  FormHelperText,
  FormControlLabel,
} from '@mui/material';
import {
  admissionInterestTooltip,
  inquirySectionTooltip,
  buildAdmissionInquiryPayload,
  preserveCompatibleInquiryAnswers,
  getAdmissionInquiryIdentityErrors,
} from 'src/screens/student/admissions/admission-inquiry-model';

import { TurnstileChallenge } from './turnstile-challenge';
import { projectPublicInquirySections } from './public-inquiry-schema';
import { type SiblingReview, VerifiedSiblingDialog } from './verified-sibling-dialog';
import {
  type PublicInquiryReceipt,
  readPublicInquirySubmission,
} from './public-inquiry-submission';
import {
  publicAcademicError,
  PublicAcademicField,
  publicAcademicSource,
} from './public-academic-field';

type PublicField = {
  code: string;
  label: string;
  fieldType: AdmissionFormFieldType;
  required: boolean;
  readOnly: boolean;
  displayOrder: number;
  placeholder?: string | null;
  helpText?: string | null;
  defaultValue?: string | null;
  optionsJson?: string | null;
  optionsSourceJson?: string | null;
  validationJson?: string | null;
  visibilityRuleJson?: string | null;
  requiredRuleJson?: string | null;
  isIdentityFallback?: boolean;
  bindingType?: number;
  bindingKey?: string;
};
type PublicSection = {
  code: string;
  name: string;
  displayOrder: number;
  visibilityRuleJson?: string | null;
  stepVisibilityRuleJson?: string | null;
  fields: PublicField[];
};
type PublicOffering = {
  id: string;
  name: string;
  code: string;
  boardId: string;
  boardName: string;
  mediumId: string;
  mediumName: string;
  standardId: string;
  standardName: string;
  canCreateInquiry?: boolean;
  unavailableReason?: string | null;
};
type PublicContext = {
  captchaRequired?: boolean;
  captchaSiteKey?: string | null;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  offerings: PublicOffering[];
  academicOptions?: Omit<PublicOffering, 'id' | 'name' | 'code'>[];
  admissionCycleName: string;
  source: number;
  form?: { id: string; name: string; version: number; sections: PublicSection[] } | null;
};
type InquiryValues = {
  fields: Record<string, string>;
  consentToContact: boolean;
};
type PublicInquiryDraft = { fields: PublicField[]; values: Record<string, string> };

const apiBase = `${process.env.NEXT_PUBLIC_API_URL}/api`;

const serializeValue = (field: PublicField, value: string) => {
  if ([7, 9, 11].includes(field.fieldType)) {
    try {
      JSON.parse(value);
      return value;
    } catch {
      /* Store as a JSON string. */
    }
  }
  return JSON.stringify(normalizeAdmissionEmailValue(field, value));
};

export default function PublicAdmissionInquiryScreen({ token }: { token: string }) {
  const [context, setContext] = useState<PublicContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitted, setSubmitted] = useState<PublicInquiryReceipt | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [boardId, setBoardId] = useState('');
  const [mediumId, setMediumId] = useState('');
  const [standardId, setStandardId] = useState('');
  const [offeringId, setOfferingId] = useState('');
  const [formContext, setFormContext] = useState<PublicContext | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const draft = useRef<PublicInquiryDraft | null>(null);

  const resetInquiry = useCallback(() => {
    draft.current = null;
    setContext(null);
    setLoading(true);
    setError('');
    setBoardId('');
    setMediumId('');
    setStandardId('');
    setOfferingId('');
    setFormContext(null);
    setFormLoading(false);
    setFormError('');
    setSubmitted(null);
    setSaving(false);
  }, []);

  useEffect(() => {
    resetInquiry();
  }, [token, resetInquiry]);

  const startAnotherInquiry = () => {
    resetInquiry();
    setRetry((value) => value + 1);
  };

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError('');
    fetch(`${apiBase}/public/admission-inquiries/${encodeURIComponent(token)}`, {
      cache: 'no-store',
    })
      .then((response) => {
        if (!response.ok) throw new Error('This inquiry link is unavailable or has expired.');
        return response.json() as Promise<PublicContext>;
      })
      .then((value) => {
        if (mounted) setContext(value);
      })
      .catch(() => {
        if (mounted) setError('This inquiry link is unavailable or has expired.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [token, retry]);

  const all = context?.offerings ?? [];
  const academic = context?.academicOptions ?? all;
  const unique = (items: { id: string; name: string }[]) =>
    Array.from(new Map(items.map((item) => [item.id, item])).values());
  const classOfferings = all.filter(
    (item) =>
      item.boardId === boardId && item.mediumId === mediumId && item.standardId === standardId
  );
  const matching = classOfferings.filter((item) => item.canCreateInquiry !== false);
  useEffect(() => {
    if (matching.length === 1 && !offeringId) setOfferingId(matching[0].id);
  }, [matching, offeringId]);
  useEffect(() => {
    let active = true;
    setFormContext(null);
    setFormError('');
    if (!offeringId) {
      setFormLoading(false);
      return () => {
        active = false;
      };
    }
    setFormLoading(true);
    fetch(
      `${apiBase}/public/admission-inquiries/${encodeURIComponent(token)}?offeringId=${encodeURIComponent(offeringId)}`,
      { cache: 'no-store' }
    )
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.error?.message || 'Admission is not open for the selected class.');
        if (active) setFormContext(data);
      })
      .catch((failure: Error) => {
        if (active) setFormError(failure.message);
      })
      .finally(() => {
        if (active) setFormLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, offeringId, retry]);

  return (
    <Box
      component={FormFieldSpacing}
      sx={{ minHeight: '100dvh', bgcolor: 'background.default', px: 2, py: { xs: 3, sm: 6 } }}
    >
      <Card
        variant="outlined"
        sx={{
          maxWidth: 1200,
          mx: 'auto',
          p: { xs: 1.5, sm: 2 },
          borderRadius: 2,
          overflow: 'visible',
        }}
      >
        <Stack spacing={2}>
          {context?.bannerUrl && (
            <Box
              component="img"
              src={`${process.env.NEXT_PUBLIC_API_URL}${context.bannerUrl}`}
              alt="School banner"
              sx={{ width: 1, maxHeight: 160, objectFit: 'contain' }}
            />
          )}
          {context?.logoUrl && !context.bannerUrl && (
            <Box
              component="img"
              src={`${process.env.NEXT_PUBLIC_API_URL}${context.logoUrl}`}
              alt="School logo"
              sx={{ width: 64, height: 64, objectFit: 'contain', alignSelf: 'center' }}
            />
          )}
          {!submitted && (
            <Box>
              <Typography variant="h4" component="h1">
                Admission Inquiry
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Choose a class to check admission availability, then share your details.
              </Typography>
            </Box>
          )}
          {loading && (
            <Stack role="status" aria-label="Loading inquiry form" aria-busy spacing={2}>
              <Skeleton variant="rounded" height={40} />
              <Skeleton variant="rounded" height={80} />
            </Stack>
          )}
          {error && (
            <StudentFeedback
              notificationKey="STU-0677"
              presentation="persistent"
              severity="error"
              action={<Button onClick={() => setRetry((value) => value + 1)}>Retry</Button>}
            >
              {error}
            </StudentFeedback>
          )}
          {context && !submitted && (
            <>
              <FormSectionCard
                title="Admission Interest"
                icon={GlobalIcons.admissionInterest}
                descriptionTooltip={admissionInterestTooltip}
              >
                <Typography variant="body2">
                  Admission period: {context.admissionCycleName}
                </Typography>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: {
                      xs: 'minmax(0, 1fr)',
                      sm: 'repeat(2, minmax(0, 1fr))',
                      lg:
                        matching.length > 1
                          ? 'repeat(4, minmax(0, 1fr))'
                          : 'repeat(3, minmax(0, 1fr))',
                    },
                    gap: 2,
                    alignItems: 'start',
                  }}
                >
                  <ShakingTextField error={false}>
                    <TextField
                      select
                      fullWidth
                      required
                      size="small"
                      label="Board"
                      name="boardId"
                      value={boardId}
                      disabled={saving}
                      onChange={(event) => {
                        setBoardId(event.target.value);
                        setMediumId('');
                        setStandardId('');
                        setOfferingId('');
                      }}
                    >
                      {unique(
                        academic.map((item) => ({ id: item.boardId, name: item.boardName }))
                      ).map((item) => (
                        <MenuItem key={item.id} value={item.id}>
                          {item.name}
                        </MenuItem>
                      ))}
                    </TextField>
                  </ShakingTextField>
                  <ShakingTextField error={false}>
                    <TextField
                      select
                      fullWidth
                      required
                      size="small"
                      label="Medium"
                      name="mediumId"
                      value={mediumId}
                      disabled={saving || !boardId}
                      onChange={(event) => {
                        setMediumId(event.target.value);
                        setStandardId('');
                        setOfferingId('');
                      }}
                    >
                      {unique(
                        academic
                          .filter((item) => item.boardId === boardId)
                          .map((item) => ({ id: item.mediumId, name: item.mediumName }))
                      ).map((item) => (
                        <MenuItem key={item.id} value={item.id}>
                          {item.name}
                        </MenuItem>
                      ))}
                    </TextField>
                  </ShakingTextField>
                  <ShakingTextField error={false}>
                    <TextField
                      select
                      fullWidth
                      required
                      size="small"
                      label="Class"
                      name="standardId"
                      value={standardId}
                      disabled={saving || !mediumId}
                      onChange={(event) => {
                        setStandardId(event.target.value);
                        setOfferingId('');
                      }}
                    >
                      {unique(
                        academic
                          .filter((item) => item.boardId === boardId && item.mediumId === mediumId)
                          .map((item) => ({ id: item.standardId, name: item.standardName }))
                      ).map((item) => (
                        <MenuItem key={item.id} value={item.id}>
                          {item.name}
                        </MenuItem>
                      ))}
                    </TextField>
                  </ShakingTextField>
                  {matching.length > 1 && (
                    <ShakingTextField error={false}>
                      <TextField
                        select
                        fullWidth
                        required
                        size="small"
                        label="Offering"
                        name="offeringId"
                        value={offeringId}
                        disabled={saving}
                        onChange={(event) => setOfferingId(event.target.value)}
                      >
                        {matching.map((item) => (
                          <MenuItem key={item.id} value={item.id}>
                            {item.name || item.code}
                          </MenuItem>
                        ))}
                      </TextField>
                    </ShakingTextField>
                  )}
                </Box>
              </FormSectionCard>
              {(academic.length === 0 || (standardId && matching.length === 0)) && (
                <StudentFeedback
                  notificationKey="STU-0678"
                  presentation="persistent"
                  severity="warning"
                >
                  {classOfferings.find((item) => item.unavailableReason)?.unavailableReason ||
                    'Selected class has no admission open.'}
                </StudentFeedback>
              )}
              {formLoading && (
                <Stack
                  role="status"
                  aria-label="Checking admission availability"
                  aria-busy
                  spacing={2}
                >
                  <Skeleton variant="rounded" height={40} />
                  <Skeleton variant="rounded" height={80} />
                </Stack>
              )}
              {formError && (
                <StudentFeedback
                  notificationKey="STU-0679"
                  presentation="persistent"
                  severity="warning"
                  action={<Button onClick={() => setRetry((value) => value + 1)}>Retry</Button>}
                >
                  {formError}
                </StudentFeedback>
              )}
              {formContext?.form &&
                !formLoading &&
                !formError &&
                matching.some((item) => item.id === offeringId) && (
                  <InquiryForm
                    key={offeringId}
                    token={token}
                    context={formContext}
                    offering={matching.find((item) => item.id === offeringId)!}
                    draft={draft.current}
                    onDraft={(value) => {
                      draft.current = value;
                    }}
                    onBusy={setSaving}
                    onSubmitted={setSubmitted}
                  />
                )}
            </>
          )}
          {submitted && (
            <Stack
              role="status"
              spacing={2}
              alignItems="center"
              textAlign="center"
              sx={{ py: { xs: 3, sm: 4 } }}
            >
              <Iconify
                icon="mdi:check-circle-outline"
                width={54}
                color="success.main"
                aria-hidden
              />
              <Typography variant="h5" component="h1">
                Thank you!
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Your inquiry has been received. The school will contact you soon.
              </Typography>
              {submitted.inquiryNumber && (
                <>
                  <Stack spacing={0.5}>
                    <Typography variant="body2" color="text.secondary">
                      Inquiry number
                    </Typography>
                    <Typography variant="h6" sx={{ overflowWrap: 'anywhere' }}>
                      {submitted.inquiryNumber}
                    </Typography>
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    If you provided an email address, look for a confirmation email with your
                    inquiry number.
                  </Typography>
                </>
              )}
              <Button size="small" variant="contained" onClick={startAnotherInquiry}>
                Submit Another Inquiry
              </Button>
            </Stack>
          )}
        </Stack>
      </Card>
    </Box>
  );
}

function InquiryForm({
  token,
  context,
  offering,
  draft,
  onDraft,
  onBusy,
  onSubmitted,
}: {
  token: string;
  context: PublicContext;
  offering: PublicOffering;
  draft: PublicInquiryDraft | null;
  onDraft: (value: PublicInquiryDraft) => void;
  onBusy: (busy: boolean) => void;
  onSubmitted: (receipt: PublicInquiryReceipt) => void;
}) {
  const { readingPhoto, onPhotoReading } = useAdmissionPhotoReads();
  const formRef = useRef<HTMLFormElement>(null);
  const lastFocusedSubmit = useRef(0);
  const reviewRequested = useRef(false);
  const [requestError, setRequestError] = useState('');
  const [siblingReview, setSiblingReview] = useState<SiblingReview | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const captchaRequired = context.captchaRequired === true;
  const submission = useRef<{ payload: string; requestId?: string } | null>(null);
  const inquiryUrl = `${apiBase}/public/admission-inquiries/${encodeURIComponent(token)}`;
  const sections = projectPublicInquirySections(context.form?.sections ?? [])
    .map((section) => ({
      ...section,
      fields: section.fields.filter((field) => !field.isIdentityFallback),
    }))
    .filter((section) => section.fields.length > 0);
  const fields = sections.flatMap((section) => section.fields);
  const initialValues: InquiryValues = {
    fields: preserveCompatibleInquiryAnswers(draft?.fields ?? [], fields, draft?.values ?? {}),
    consentToContact: false,
  };
  const validationSchema = Yup.object({
    fields: Yup.lazy((answers: unknown) => {
      const values = (answers && typeof answers === 'object' ? answers : {}) as Record<
        string,
        string
      >;
      const visible = sections.filter(
        (section) =>
          isAdmissionRuleVisible(section.stepVisibilityRuleJson, values) &&
          isAdmissionRuleVisible(section.visibilityRuleJson, values)
      );
      return visible
        .flatMap((section) => section.fields)
        .filter(
          (field) =>
            isAdmissionRuleVisible(field.visibilityRuleJson, values) && publicAcademicSource(field)
        )
        .reduce(
          (schema, field) =>
            schema.test(`public-academic-${field.code}`, (_answer, validation) => {
              const message = publicAcademicError(field, fields, values, offering);
              return message
                ? validation.createError({ path: `${validation.path}.${field.code}`, message })
                : true;
            }),
          buildDynamicAdmissionYupSchema({
            sections: sections.filter((section) =>
              isAdmissionRuleVisible(
                section.stepVisibilityRuleJson,
                (answers && typeof answers === 'object' ? answers : {}) as Record<string, string>
              )
            ),
          })
        );
    }),
    consentToContact: Yup.boolean().oneOf([true], 'Please agree to be contacted.'),
  });
  const formik = useFormik<InquiryValues>({
    initialValues,
    validationSchema,
    onSubmit: async (values) => {
      if (readingPhoto || siblingReview) return;
      setRequestError('');
      const visibleFields = sections
        .filter(
          (section) =>
            isAdmissionRuleVisible(section.visibilityRuleJson, values.fields) &&
            isAdmissionRuleVisible(section.stepVisibilityRuleJson, values.fields)
        )
        .flatMap((section) => section.fields)
        .filter(
          (field) =>
            field.fieldType !== 12 &&
            isAdmissionRuleVisible(field.visibilityRuleJson, values.fields)
        );
      const mappedFields = visibleFields.map((field) => ({
        ...field,
        id: field.code,
        bindingType: field.bindingType ?? (field.bindingKey ? 0 : 1),
      })) as AdmissionFormField[];
      const identity = buildAdmissionInquiryPayload(
        {
          admissionCycleId: '',
          boardId: offering.boardId,
          mediumId: offering.mediumId,
          standardId: offering.standardId,
          offeringId: offering.id,
          source: context.source as AdmissionInquirySource,
          sourceDetail: '',
          fields: values.fields,
        },
        mappedFields,
        { ...offering, admissionCycleId: '' } as AdmissionOfferingListItem
      );
      const { fieldErrors, message } = getAdmissionInquiryIdentityErrors(
        identity,
        mappedFields,
        values
      );
      if (Object.keys(fieldErrors).length || message) {
        if (Object.keys(fieldErrors).length) formik.setErrors({ fields: fieldErrors });
        if (message) setRequestError(message);
        return;
      }
      const payload = {
        admissionOfferingId: offering.id,
        expectedInquiryFormId: context.form?.id,
        boardId: offering.boardId,
        mediumId: offering.mediumId,
        standardId: offering.standardId,
        applicantFirstName: identity.applicantFirstName,
        applicantLastName: identity.applicantLastName,
        applicantDateOfBirth: identity.applicantDateOfBirth,
        guardianFirstName: identity.guardianFirstName,
        guardianLastName: identity.guardianLastName,
        guardianPhone: identity.guardianPhone,
        guardianEmail: identity.guardianEmail,
        parentRelationship: identity.parentRelationship,
        consentToContact: values.consentToContact,
        preferredLanguageCode: identity.preferredLanguageCode,
        formValues: visibleFields
          .filter((field) => !field.isIdentityFallback)
          .map((field) => ({
            fieldCode: field.code,
            valueJson: serializeValue(field, values.fields[field.code] ?? ''),
          })),
      };

      const sendInquiry = async (
        challengeToken: string | null,
        verified?: { studentId: string; accessToken: string }
      ) => {
        if (captchaRequired && !challengeToken)
          throw new Error('Complete the security check before submitting your inquiry.');
        const body = verified ? { ...payload, siblingStudentId: verified.studentId } : payload;
        const serializedPayload = JSON.stringify(body);
        if (submission.current?.payload !== serializedPayload) {
          let requestId: string | undefined;
          try {
            requestId = globalThis.crypto?.randomUUID?.();
          } catch {
            // The server also deduplicates by payload when this optional browser ID is unavailable.
          }
          submission.current = { payload: serializedPayload, requestId };
        }
        return fetch(verified ? `${inquiryUrl}/verified-parent-submissions` : inquiryUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(challengeToken && { 'X-Turnstile-Token': challengeToken }),
            ...(verified && { Authorization: `Bearer ${verified.accessToken}` }),
          },
          body: JSON.stringify({ ...body, requestId: submission.current.requestId }),
        });
      };

      if (reviewRequested.current) {
        setSiblingReview({
          admissionOfferingId: offering.id,
          guardianPhone: identity.guardianPhone,
          guardianEmail: identity.guardianEmail,
          parentRelationship: identity.parentRelationship,
          captchaRequired,
          captchaSiteKey: context.captchaSiteKey,
          submit: (studentId, accessToken, challengeToken) =>
            sendInquiry(challengeToken, { studentId, accessToken }),
        });
        return;
      }

      try {
        const response = await sendInquiry(captchaToken);
        onSubmitted(
          await readPublicInquirySubmission(
            response,
            'We could not receive your inquiry. Check the details and try again.'
          )
        );
      } catch (failure) {
        setRequestError(
          failure instanceof Error
            ? failure.message
            : 'We could not receive your inquiry. Check the details and try again.'
        );
      } finally {
        if (captchaRequired) {
          setCaptchaToken(null);
          setCaptchaReset((value) => value + 1);
        }
      }
    },
  });
  useEffect(() => {
    onBusy(formik.isSubmitting || readingPhoto || Boolean(siblingReview));
  }, [formik.isSubmitting, onBusy, readingPhoto, siblingReview]);
  useEffect(() => {
    if (
      !formik.submitCount ||
      formik.isValidating ||
      formik.isSubmitting ||
      !Object.keys(formik.errors).length ||
      lastFocusedSubmit.current === formik.submitCount
    )
      return;
    const invalid = formRef.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"]:not([type="hidden"]):not(:disabled):not([aria-disabled="true"])'
    );
    if (!invalid) return;
    lastFocusedSubmit.current = formik.submitCount;
    invalid.focus();
    invalid.scrollIntoView?.({ block: 'center' });
  }, [formik.submitCount, formik.isValidating, formik.isSubmitting, formik.errors]);
  useAdmissionAddressSync(
    sections,
    formik.values.fields,
    (changes) => {
      formik.setValues((current) => ({ ...current, fields: { ...current.fields, ...changes } }));
    },
    formik.isSubmitting || readingPhoto
  );
  useEffect(() => {
    onDraft({ fields, values: formik.values.fields });
  }, [fields, formik.values.fields, onDraft]);
  const fieldErrors = formik.errors.fields as Record<string, string> | undefined;
  const touchedFields = formik.touched.fields as Record<string, boolean> | undefined;
  const contactRoleField = fields.find(
    (field) => canonicalInquiryBinding(field) === 'Inquiry.ParentRelationship'
  );
  const guardianSelected = Boolean(
    contactRoleField && formik.values.fields[contactRoleField.code]?.toLowerCase() === 'guardian'
  );

  const submitInquiry = (linkSibling: boolean, event?: FormEvent<HTMLFormElement>) => {
    if (formik.isSubmitting || siblingReview) {
      event?.preventDefault();
      return;
    }
    reviewRequested.current = linkSibling;
    formik.handleSubmit(event);
  };

  const inquiryForm = (
    <Box
      component="form"
      ref={formRef}
      noValidate
      onSubmit={(event) => submitInquiry(false, event)}
    >
      <Stack spacing={2}>
        {context.form && (
          <>
            <Typography variant="h6" component="h2">
              {context.form.name}
            </Typography>
            <Stack component={FormFieldSpacing} spacing={2}>
              {sections
                .filter(
                  (section) =>
                    isAdmissionRuleVisible(section.visibilityRuleJson, formik.values.fields) &&
                    isAdmissionRuleVisible(section.stepVisibilityRuleJson, formik.values.fields)
                )
                .map((section) => (
                  <FormSectionCard
                    key={section.code}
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
                      renderField={(field) => {
                        const RuntimeField = publicAcademicSource(field)
                          ? PublicAcademicField
                          : AdmissionRuntimeField;
                        const error =
                          formik.submitCount > 0 || touchedFields?.[field.code]
                            ? fieldErrors?.[field.code]
                            : undefined;
                        return (
                          <RuntimeField
                            fields={fields}
                            offering={offering}
                            optionsResolved
                            enableNativeCameraCapture
                            key={field.code}
                            onBusyChange={(busy) => onPhotoReading(field.code, busy)}
                            field={field}
                            value={formik.values.fields[field.code] ?? ''}
                            disabled={
                              readingPhoto ||
                              formik.isSubmitting ||
                              field.readOnly ||
                              isAdmissionCopiedAddressField(field, sections, formik.values.fields)
                            }
                            error={error && (getAdmissionValidationMessage(field) || error)}
                            formValues={formik.values.fields}
                            onChange={(value) => {
                              const previous = formik.values.fields[field.code];
                              const resetPrimary =
                                canonicalInquiryBinding(field) === 'Inquiry.ParentRelationship' &&
                                previous &&
                                previous !== value;
                              formik.setValues((current) => ({
                                ...current,
                                fields: {
                                  ...current.fields,
                                  ...dependentAdmissionFieldValues(
                                    fields.map((item) => ({
                                      ...item,
                                      optionsJson: item.optionsSourceJson ?? item.optionsJson,
                                    })),
                                    field.code,
                                    current.fields
                                  ),
                                  ...(resetPrimary
                                    ? Object.fromEntries(
                                        fields
                                          .filter((item) =>
                                            [
                                              'Guardian.FirstName',
                                              'Guardian.LastName',
                                              'Guardian.Mobile',
                                              'Guardian.Email',
                                            ].includes(canonicalInquiryBinding(item) ?? '')
                                          )
                                          .map((item) => [item.code, ''])
                                      )
                                    : {}),
                                  [field.code]: value,
                                },
                              }));
                            }}
                            onBlur={() => formik.setFieldTouched(`fields.${field.code}`, true)}
                          />
                        );
                      }}
                    />
                  </FormSectionCard>
                ))}
            </Stack>
          </>
        )}
        {guardianSelected && (
          <Typography variant="body2" color="text.secondary">
            The school will confirm this guardian&apos;s school-contact responsibility before
            continuing admission.
          </Typography>
        )}
        <ShakingTextField error={Boolean(formik.submitCount > 0 && formik.errors.consentToContact)}>
          <FormControlLabel
            control={
              <Checkbox
                size="small"
                disabled={readingPhoto || formik.isSubmitting}
                required
                name="consentToContact"
                slotProps={{
                  input: {
                    'aria-invalid': Boolean(
                      formik.submitCount > 0 && formik.errors.consentToContact
                    ),
                    'aria-describedby':
                      formik.submitCount > 0 && formik.errors.consentToContact
                        ? 'inquiry-consent-error'
                        : undefined,
                  },
                }}
                checked={formik.values.consentToContact}
                onChange={(_, checked) => formik.setFieldValue('consentToContact', checked)}
              />
            }
            label="I agree that the school may contact me about this admission inquiry."
          />
          {formik.submitCount > 0 && formik.errors.consentToContact && (
            <FormHelperText error id="inquiry-consent-error">
              {formik.errors.consentToContact}
            </FormHelperText>
          )}
        </ShakingTextField>
        {captchaRequired && !siblingReview && (
          <TurnstileChallenge
            siteKey={context.captchaSiteKey}
            resetKey={captchaReset}
            onTokenChange={setCaptchaToken}
          />
        )}
        {requestError && (
          <StudentFeedback notificationKey="STU-0682" presentation="persistent" severity="error">
            {requestError}
          </StudentFeedback>
        )}
        <Stack
          component="footer"
          aria-label="Inquiry form actions"
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          justifyContent="flex-end"
          sx={{
            position: 'sticky',
            bottom: 0,
            zIndex: 1,
            bgcolor: 'background.paper',
            borderTop: 1,
            borderColor: 'divider',
            py: 1,
          }}
        >
          <Button
            type="button"
            size="small"
            variant="outlined"
            disabled={readingPhoto || formik.isSubmitting}
            onClick={() => submitInquiry(true)}
          >
            Link a sibling
          </Button>
          <LoadingButton
            type="submit"
            loading={formik.isSubmitting && !reviewRequested.current}
            startIcon={<Iconify icon={GlobalIcons.submit} />}
            size="small"
            variant="contained"
            disabled={readingPhoto || formik.isSubmitting || (captchaRequired && !captchaToken)}
          >
            Submit
          </LoadingButton>
        </Stack>
      </Stack>
    </Box>
  );

  return (
    <>
      {inquiryForm}
      {siblingReview && (
        <VerifiedSiblingDialog
          inquiryUrl={inquiryUrl}
          review={siblingReview}
          onClose={() => setSiblingReview(null)}
          onSubmitted={onSubmitted}
        />
      )}
    </>
  );
}
