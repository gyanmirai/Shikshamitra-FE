import type { AdmissionInquiry } from 'src/redux/student/admissions/admission-inquiries-api';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Box, Stack, Button, Typography } from '@mui/material';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';
import { useGetAcademicOrganizationOptionsQuery } from 'src/redux/academicOrganizationOptions/academicOrganizationOptionsApi';

import { InquiryInterestFieldsSkeleton } from './inquiry-form-skeleton';
import { getAdmissionInquirySections } from '../admission-inquiry-model';
import { buildAdmissionPrintDocument } from '../form-print/form-print-model';
import { inquiryStatusColor, inquiryStatusLabel } from './admission-inquiry-list-options';

import type { AdmissionPrintField } from '../form-print/form-print-model';

const isStudentProfilePhoto = (field: AdmissionPrintField) =>
  Boolean(field.imageUrl) && field.bindingKey?.toLowerCase() === 'applicant.profilephoto';

export function InquiryViewDialog({
  inquiry,
  error,
  academicYearId,
  onRetry,
  onClose,
}: {
  inquiry?: AdmissionInquiry;
  error?: boolean;
  academicYearId?: string;
  onRetry: () => void;
  onClose: () => void;
}) {
  return (
    <CustomDialog
      open
      fullWidth
      maxWidth="md"
      hasForm={false}
      guardUnsavedChanges={false}
      title="View Inquiry"
      titleInfo="Review the saved admission interest and form answers."
      titleInfoPlacement="right"
      handleClose={onClose}
    >
      <DialogScrollContent>
        {error ? (
          <StudentFeedback
            notificationKey="STU-0400"
            presentation="inline"
            severity="error"
            action={
              <Button size="small" color="inherit" onClick={onRetry}>
                Retry
              </Button>
            }
          >
            Inquiry details could not be loaded.
          </StudentFeedback>
        ) : inquiry ? (
          <InquirySavedDetails inquiry={inquiry} academicYearId={academicYearId} />
        ) : (
          <Box role="status" aria-label="Loading Inquiry" aria-busy>
            <InquiryInterestFieldsSkeleton />
          </Box>
        )}
      </DialogScrollContent>
    </CustomDialog>
  );
}

function InquirySavedDetails({
  inquiry,
  academicYearId,
}: {
  inquiry: AdmissionInquiry;
  academicYearId?: string;
}) {
  const hierarchy = useGetAcademicOrganizationOptionsQuery(
    { academicYearId: academicYearId ?? '' },
    { skip: !academicYearId || (!inquiry.boardId && !inquiry.mediumId) }
  );
  const board = hierarchy.currentData?.items.find((node) => node.boardId === inquiry.boardId);
  const medium = hierarchy.currentData?.items.find((node) => node.mediumId === inquiry.mediumId);
  const definition = inquiry.formDefinition;
  const sections = definition
    ? buildAdmissionPrintDocument({
        definition: {
          name: definition.name,
          defaultLanguage: definition.defaultLanguage,
          sections: getAdmissionInquirySections(definition),
        },
        values: Object.fromEntries(
          (inquiry.formValues ?? []).map(({ fieldCode, valueJson }) => [fieldCode, valueJson ?? ''])
        ),
        language: inquiry.preferredLanguageCode || definition.defaultLanguage,
        mode: 'filled',
      }).steps.flatMap((step) => step.sections)
    : [];

  return (
    <Stack spacing={2}>
      <DetailSection
        title="Admission Interest"
        icon={GlobalIcons.admissionInterest}
        helpText="Admission period, academic choices, and current inquiry status."
        action={
          <Label color={inquiryStatusColor(inquiry.status)}>
            {inquiryStatusLabel(inquiry.status)}
          </Label>
        }
        collapsible
        defaultExpanded
      >
        <DetailGrid desktopColumns={3} desktopMinWidth={680}>
          <DetailField
            label="Admission period"
            value={inquiry.admissionCycleName}
            labelAppearance="standard"
          />
          <DetailField label="Board" value={board?.boardName} labelAppearance="standard" />
          <DetailField label="Medium" value={medium?.mediumName} labelAppearance="standard" />
          <DetailField label="Class" value={inquiry.standardName} labelAppearance="standard" />
          <DetailField
            label="Offering"
            value={inquiry.admissionOfferingCode}
            labelAppearance="standard"
          />
        </DetailGrid>
      </DetailSection>
      {sections.map((section) => (
        <DetailSection
          key={section.key}
          title={section.title}
          icon={GlobalIcons.admissionStudent}
          helpText="Saved answers from this inquiry’s form."
          collapsible
          defaultExpanded
        >
          <Stack spacing={2}>
            {section.entries.map((entry) => {
              const profilePhotos = entry.fields.filter(isStudentProfilePhoto);
              const fields = entry.fields.filter((field) => !isStudentProfilePhoto(field));
              return (
                <Stack key={entry.key} spacing={1}>
                  {entry.label && <Typography variant="subtitle2">{entry.label}</Typography>}
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(0, 1fr)',
                      gap: 2,
                      minWidth: 0,
                      ...(profilePhotos.length > 0 && fields.length > 0
                        ? {
                            '@container (min-width: 680px)': {
                              gridTemplateColumns: '112px minmax(0, 1fr)',
                              alignItems: 'center',
                            },
                          }
                        : {}),
                    }}
                  >
                    {profilePhotos.length > 0 && (
                      <Stack spacing={1.5} alignItems="center">
                        {profilePhotos.map((field) => (
                          <Stack key={field.key} spacing={1} alignItems="center">
                            <Box
                              component="img"
                              src={field.imageUrl}
                              alt={field.label}
                              sx={{
                                width: 88,
                                height: 88,
                                borderRadius: '50%',
                                objectFit: 'cover',
                                border: 1,
                                borderColor: 'divider',
                              }}
                            />
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              textAlign="center"
                              sx={{ overflowWrap: 'anywhere' }}
                            >
                              {field.label}
                            </Typography>
                          </Stack>
                        ))}
                      </Stack>
                    )}
                    {fields.length > 0 && (
                      <Box
                        sx={{
                          minWidth: 0,
                          ...(profilePhotos.length > 0 && {
                            '@container (min-width: 680px)': {
                              borderLeft: 1,
                              borderColor: 'divider',
                              pl: 2,
                            },
                          }),
                        }}
                      >
                        <DetailGrid desktopColumns={3} desktopMinWidth={680}>
                          {fields.map((field) => (
                            <DetailField
                              key={field.key}
                              label={field.label}
                              labelAppearance="standard"
                              fullWidth={field.kind === 'multiline' || field.kind === 'static'}
                              value={
                                field.imageUrl ? (
                                  <Box
                                    component="img"
                                    src={field.imageUrl}
                                    alt={field.label}
                                    sx={{
                                      width: 96,
                                      height: 96,
                                      maxWidth: '100%',
                                      borderRadius: 1,
                                      objectFit: 'cover',
                                    }}
                                  />
                                ) : field.kind === 'static' ? (
                                  field.helpText
                                ) : (
                                  field.value
                                )
                              }
                            />
                          ))}
                        </DetailGrid>
                      </Box>
                    )}
                  </Box>
                </Stack>
              );
            })}
          </Stack>
        </DetailSection>
      ))}
      {sections.length === 0 && (
        <DetailSection
          title="Inquiry Details"
          icon={GlobalIcons.admissionStudent}
          helpText="Contact details saved on the inquiry."
          collapsible
          defaultExpanded
        >
          <DetailGrid desktopColumns={3} desktopMinWidth={680}>
            <DetailField
              label="Student name"
              value={inquiry.applicantName}
              labelAppearance="standard"
            />
            <DetailField
              label="Parent name"
              value={inquiry.guardianName}
              labelAppearance="standard"
            />
            <DetailField
              label="Parent mobile"
              value={inquiry.normalizedPhone}
              labelAppearance="standard"
            />
            <DetailField label="Parent email" value={inquiry.email} labelAppearance="standard" />
          </DetailGrid>
        </DetailSection>
      )}
    </Stack>
  );
}
