import type { AdmissionInquiry } from 'src/redux/student/admissions/admission-inquiries-api';

import { Stack, Typography } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';

import { inquiryContactMatches } from './admission-inquiry-parent-review-model';
import { InquiryFamilyParents, InquiryFamilyChildren } from './admission-inquiry-family-details';

import type { InquiryFamilyReview } from './admission-inquiry-parent-review-model';

type Props = {
  families: InquiryFamilyReview[];
  selectedFamily?: InquiryFamilyReview;
  onSelect: (familyId: string) => void;
  disabled: boolean;
  error?: string;
  guardianPhone: string;
  guardianEmail?: string;
  currentChild?: Pick<AdmissionInquiry, 'applicantId' | 'applicantName' | 'inquiryNumber'>;
  linked?: boolean;
  readOnly?: boolean;
};

/** Family selection is explicit; children are read-only context for the link. */
export function AdmissionInquiryFamilyReview({
  families,
  selectedFamily,
  onSelect,
  disabled,
  error,
  guardianPhone,
  guardianEmail = '',
  currentChild,
  linked = false,
  readOnly = false,
}: Props) {
  const contactMatches = inquiryContactMatches(
    selectedFamily?.children ?? families.flatMap((family) => family.children),
    guardianPhone,
    guardianEmail
  );
  const mobileMatches = contactMatches.some((contact) => contact.byPhone);
  const emailMatches = contactMatches.some((contact) => contact.byEmail);
  const matchingContacts =
    mobileMatches && emailMatches
      ? 'The parent mobile number and email address match'
      : mobileMatches
        ? 'The parent mobile number matches'
        : emailMatches
          ? 'The parent email address matches'
          : '';
  const contactMessage = matchingContacts
    ? `${matchingContacts}${selectedFamily ? '' : ' existing records'}.`
    : '';
  const singleChild = selectedFamily?.children.length === 1;
  const message = [
    singleChild ? 'We found a possible sibling.' : 'We found possible siblings.',
    contactMessage,
    !readOnly &&
      (singleChild
        ? 'Confirm both children belong to the same family.'
        : 'Confirm the children belong to the same family.'),
  ]
    .filter(Boolean)
    .join(' ');
  const labels = families.map((family) =>
    family.children.map((child) => child.applicantName).join(', ')
  );
  const references = families.map((family) =>
    [...new Set(family.children.map((child) => child.existingInquiryNumber).filter(Boolean))].join(
      ', '
    )
  );
  const options = families.map((family, index) => {
    const label = labels[index];
    if (!labels.some((other, otherIndex) => otherIndex !== index && other === label))
      return { value: family.familyId, label };
    const reference = references[index];
    const repeatedReference = references.some(
      (other, otherIndex) =>
        otherIndex !== index && labels[otherIndex] === label && other === reference
    );
    const detail = reference && !repeatedReference ? reference : family.familyId;
    return { value: family.familyId, label: `${label} · ${detail}` };
  });
  const children = selectedFamily?.children ?? [];
  const reviewedChildren = currentChild
    ? [
        {
          applicantId: currentChild.applicantId,
          applicantName: currentChild.applicantName,
          existingInquiryNumber: currentChild.inquiryNumber,
        },
        ...children.filter((child) => child.applicantId !== currentChild.applicantId),
      ].sort((left, right) => left.applicantName.localeCompare(right.applicantName))
    : children;
  return (
    <Stack spacing={2} sx={{ minWidth: 0 }}>
      {!linked && families.length > 0 && <Typography variant="body2">{message}</Typography>}
      {families.length > 1 && (
        <ShakingTextField error={Boolean(error)}>
          <CustomSelect
            name="inquirySiblingFamily"
            label="Family"
            required={!readOnly}
            fullWidth
            size="small"
            value={selectedFamily?.familyId ?? ''}
            disabled={disabled}
            options={options}
            onChange={(value) => onSelect(String(value))}
            error={Boolean(error)}
            helperText={error}
          />
        </ShakingTextField>
      )}
      {currentChild && selectedFamily && <InquiryFamilyParents parents={selectedFamily.parents} />}
      {selectedFamily && (
        <InquiryFamilyChildren
          children={reviewedChildren}
          showSection={Boolean(currentChild)}
          includesUnlinkedInquiry={Boolean(currentChild) && !linked}
        />
      )}
    </Stack>
  );
}
