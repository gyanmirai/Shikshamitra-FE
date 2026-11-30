import 'simplebar-react/dist/simplebar.min.css';

import type {
  DuplicateMatch,
  AdmissionInquiry,
} from 'src/redux/student/admissions/admission-inquiries-api';

import { useState } from 'react';
import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { createRoot } from 'react-dom/client';
import { configureStore } from '@reduxjs/toolkit';
import { Snackbar } from 'src/components/snackbar';
import { Scrollbar } from 'src/components/scrollbar';
import { createTheme } from 'src/theme/create-theme';
import { FormSectionCard } from 'src/components/form-section-card';
import { ThemeProvider, useColorScheme } from '@mui/material/styles';
import { defaultSettings } from 'src/components/settings/config-settings';
import { Box, Stack, Button, TextField, Typography, CssBaseline } from '@mui/material';
import { AdmissionInquiryDuplicateMatches } from 'src/screens/student/admissions/admission-inquiry-duplicate-matches';
import { InquiryFamilyConfirmation } from 'src/screens/student/admissions/inquiry-management/inquiry-family-confirmation';

const params = new URLSearchParams(window.location.search);
const fixtureStore = configureStore({
  reducer: { confirmPopup: () => ({ isChanges: true }), [api.reducerPath]: api.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware),
});
const long = params.has('long');
const parentName = long
  ? 'QA Father With A Very Long Saved Family Name For Responsive Review'
  : 'QA Father';
const email = long
  ? 'qa.parent.with.a.long.contact.address.for.responsive.review@example.com'
  : 'qa.parent@example.com';
const match: DuplicateMatch = {
  applicantId: 'synthetic-child-1',
  familyId: 'synthetic-family-1',
  applicantName: long
    ? 'QA Existing Child With A Very Long Saved Applicant Name'
    : 'QA Existing Child',
  existingInquiryId: 'synthetic-inquiry-1',
  existingInquiryNumber: 'INQ-2026-000030',
  existingInquiryAdmissionCycleId: params.has('previousCycle') ? 'previous-cycle' : 'current-cycle',
  dateOfBirth: '2019-06-23',
  guardianPhone: '9876543210',
  guardianEmail: email,
  canLinkFamily: !params.has('denied'),
  matchByEmail: true,
  matchByMobile: !params.has('emailOnly'),
  parents: params.has('noParents')
    ? []
    : [
        {
          sourceApplicantId: 'synthetic-child-1',
          relationship: 'father',
          name: parentName,
          firstName: 'QA',
          email,
          mobile: '9876543210',
        },
        {
          sourceApplicantId: 'synthetic-child-1',
          relationship: 'mother',
          name: 'QA Mother',
          firstName: 'QA',
          mobile: '9876543210',
        },
      ],
};

if (params.has('single')) match.parents = match.parents?.slice(0, 1);

const linkedInquiry = {
  id: 'synthetic-inquiry-target',
  applicantId: 'synthetic-child-target',
  applicantName: 'QA Current Child',
  inquiryNumber: 'INQ-2026-000029',
  familyId: match.familyId,
  hasLinkedSiblings: true,
} as AdmissionInquiry;

async function loadLinkedInquiries() {
  return {
    inquiry: linkedInquiry,
    matches: Array.from({ length: long ? 12 : 2 }, (_, index) => ({
      ...match,
      applicantId: `synthetic-sibling-${index}`,
      existingInquiryNumber: `INQ-2026-0000${30 + index}`,
      applicantName: index === 0 ? match.applicantName : 'QA Child With Shared Name',
    })),
  };
}

function LinkedInquiriesReview() {
  const [open, setOpen] = useState(false);

  return (
    <Box sx={{ p: 2 }}>
      <Button size="small" onClick={() => setOpen(true)}>
        Review linked siblings
      </Button>
      {open && (
        <InquiryFamilyConfirmation
          inquiry={linkedInquiry}
          readOnly
          dirty={false}
          busy={false}
          onConfirmed={() => {}}
          onBusyChange={() => {}}
          listReview={{ load: loadLinkedInquiries, onClose: () => setOpen(false) }}
        />
      )}
    </Box>
  );
}

function Workspace() {
  const { mode, setMode } = useColorScheme();
  const [busy, setBusy] = useState(false);
  const [links, setLinks] = useState(0);
  const [reviewKey, setReviewKey] = useState(0);
  const changeTheme = (
    <Button size="small" onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}>
      Change theme
    </Button>
  );

  if (params.has('listReview')) {
    return (
      <Box sx={{ p: 2 }}>
        {changeTheme}
        <LinkedInquiriesReview />
      </Box>
    );
  }

  return (
    <Stack sx={{ height: '100dvh', minHeight: 0, bgcolor: 'background.default' }}>
      <Stack direction="row" alignItems="center" useFlexGap flexWrap="wrap" gap={1} sx={{ p: 2 }}>
        <Typography component="h1" variant="h6" sx={{ mr: 'auto' }}>
          New inquiry · Synthetic UI test
        </Typography>
        {changeTheme}
      </Stack>
      <Scrollbar fillContent sx={{ flex: 1, minHeight: 0, minWidth: 0 }}>
        <Stack spacing={2} sx={{ p: 2, minWidth: 0 }}>
          <FormSectionCard title="Family Contact">
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
                gap: 2,
              }}
            >
              <TextField
                size="small"
                label="Parent or guardian name"
                value="QA Parent"
                slotProps={{ input: { readOnly: true } }}
              />
              <TextField
                size="small"
                label="Mobile number"
                value={params.has('emailOnly') ? '9876543211' : '9876543210'}
                slotProps={{ input: { readOnly: true } }}
              />
            </Box>
          </FormSectionCard>
          <AdmissionInquiryDuplicateMatches
            matches={
              params.has('multi')
                ? [
                    match,
                    {
                      ...match,
                      applicantId: 'synthetic-child-2',
                      familyId: 'synthetic-family-2',
                      applicantName: 'QA Second Candidate',
                      parents: match.parents?.map((parent) => ({
                        ...parent,
                        sourceApplicantId: 'synthetic-child-2',
                      })),
                    },
                  ]
                : params.has('siblings')
                  ? [
                      match,
                      {
                        ...match,
                        applicantId: 'synthetic-child-2',
                        applicantName: 'QA Second Child',
                        parents: match.parents?.map((parent) => ({
                          ...parent,
                          sourceApplicantId: 'synthetic-child-2',
                        })),
                      },
                    ]
                  : [match]
            }
            guardianPhone={params.has('emailOnly') ? '9876543211' : '9876543210'}
            guardianEmail={email}
            applicantName={params.has('duplicate') ? match.applicantName : 'QA New Child'}
            applicantDateOfBirth="2019-06-23"
            admissionCycleId="current-cycle"
            presentation={params.has('dialog') ? 'dialog' : 'inline'}
            reviewKey={reviewKey}
            busy={busy}
            onUseExisting={async () => {
              setLinks((value) => value + 1);
              setBusy(true);
              // Keep the real confirmation busy long enough to inspect its locks, then
              // finish locally without a control hidden behind the modal backdrop.
              await new Promise<void>((resolve) => {
                setTimeout(resolve, 1500);
              });
              setBusy(false);
            }}
          />
        </Stack>
      </Scrollbar>
      <Stack
        component="footer"
        spacing={1}
        sx={{ p: 2, flexShrink: 0, borderTop: 1, borderColor: 'divider' }}
      >
        <Typography variant="caption">
          Synthetic callbacks only. No real inquiry or parent account is changed.
        </Typography>
        {params.has('dialog') && (
          <Button
            size="small"
            variant="outlined"
            onClick={() => setReviewKey((value) => value + 1)}
          >
            Review matches
          </Button>
        )}
        <Typography component="output" aria-label="Sibling confirmations">
          {links}
        </Typography>
      </Stack>
      <Snackbar />
    </Stack>
  );
}

createRoot(document.getElementById('root')!).render(
  <Provider store={fixtureStore}>
    <ThemeProvider theme={createTheme(defaultSettings)} defaultMode="light">
      <CssBaseline />
      <Workspace />
    </ThemeProvider>
  </Provider>
);
