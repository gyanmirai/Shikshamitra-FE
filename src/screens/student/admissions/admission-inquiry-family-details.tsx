import type { DuplicateMatch } from 'src/redux/student/admissions/admission-inquiries-api';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Divider, Typography } from '@mui/material';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';

import type { InquiryParentOption } from './admission-inquiry-parent-review-model';

export function InquiryFamilyParents({ parents }: { parents: InquiryParentOption[] }) {
  return (
    <DetailSection
      title="Saved Parent Details"
      icon={GlobalIcons.family}
      helpText="Names, relationships, and contact details already saved for the selected family."
    >
      {parents.length ? (
        <Stack spacing={1.5} divider={<Divider flexItem />}>
          {parents.map(({ key, parent }) => (
            <Stack key={key} spacing={1} sx={{ minWidth: 0 }}>
              <Stack direction="row" alignItems="baseline" gap={1} flexWrap="wrap">
                <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
                  {parent.name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {parent.relationship === 'father'
                    ? 'Father'
                    : parent.relationship === 'mother'
                      ? 'Mother'
                      : 'Parent'}
                </Typography>
              </Stack>
              {(parent.mobile || parent.email) && (
                <DetailGrid>
                  {parent.mobile && (
                    <DetailField
                      label="Mobile number"
                      value={parent.mobile}
                      labelAppearance="standard"
                    />
                  )}
                  {parent.email && (
                    <DetailField
                      label="Email address"
                      value={parent.email}
                      labelAppearance="standard"
                    />
                  )}
                </DetailGrid>
              )}
            </Stack>
          ))}
        </Stack>
      ) : (
        <Typography variant="body2" color="text.secondary">
          Saved parent details are unavailable for this family.
        </Typography>
      )}
    </DetailSection>
  );
}

export function InquiryFamilyChildren({
  children,
  showSection,
  includesUnlinkedInquiry,
}: {
  children: (Pick<DuplicateMatch, 'applicantName' | 'existingInquiryNumber'> & {
    applicantId?: string | null;
  })[];
  showSection: boolean;
  includesUnlinkedInquiry: boolean;
}) {
  const list = (
    <Box
      component="ul"
      role="list"
      aria-label={includesUnlinkedInquiry ? 'Children in review' : 'Children in this family'}
      sx={{ m: 0, p: 0, listStyle: 'none' }}
    >
      {children.map((child) => (
        <Stack
          component="li"
          key={child.applicantId ?? `inquiry-${child.existingInquiryNumber}`}
          direction="row"
          spacing={1.5}
          alignItems="center"
          sx={{
            py: 1,
            minWidth: 0,
            '&:not(:last-child)': { borderBottom: 1, borderColor: 'divider' },
          }}
        >
          {!showSection && (
            <Box
              sx={{
                display: 'flex',
                p: 1,
                borderRadius: 1,
                bgcolor: 'background.neutral',
                color: 'text.secondary',
                flexShrink: 0,
              }}
            >
              <Iconify icon={GlobalIcons.studentProfile} width={20} aria-hidden />
            </Box>
          )}
          <Stack spacing={0.25} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            <Typography variant="body2" fontWeight={600}>
              {child.applicantName}
            </Typography>
            {child.existingInquiryNumber && (
              <Typography variant="caption" color="text.secondary">
                {child.existingInquiryNumber}
              </Typography>
            )}
          </Stack>
        </Stack>
      ))}
    </Box>
  );

  return showSection ? (
    <DetailSection
      title={includesUnlinkedInquiry ? 'Children in Review' : 'Children in This Family'}
      icon={GlobalIcons.studentProfile}
      helpText={
        includesUnlinkedInquiry
          ? 'Includes the current inquiry and the children already saved in the selected family.'
          : 'Saved children in the family and their inquiry numbers when available.'
      }
    >
      {list}
    </DetailSection>
  ) : (
    list
  );
}
