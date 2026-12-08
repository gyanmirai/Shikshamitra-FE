'use client';

import type { ReactNode } from 'react';
import type { RootState } from 'src/redux/store';
import type { StudentRecordProfile } from 'src/redux/student/student-profile-types';
import type { RecordChange } from 'src/redux/student/records/student-record-changes-api';
import type { RecordStructuredSection } from 'src/redux/student/records/student-record-details-api';

import * as Yup from 'yup';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { hasGrantedPermission } from 'src/utils/permissions';
import { Box, Stack, Button, Typography } from '@mui/material';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { recordsQueryUrl } from 'src/screens/student/records/records-url-state';
import { useMemo, useState, useEffect, useContext, useCallback, createContext } from 'react';
import { useGetStudentRecordChangesQuery } from 'src/redux/student/records/student-record-changes-api';

import GuardianProfileEmailDialog from './guardian-profile-email-dialog';
import { findFamilyEmailCorrection } from './student-family-email-correction';

import type { FamilyRelationship } from './student-family-email-correction';

const familyContacts = [
  { relationship: 'father', key: 'fatherDetails', label: 'Father' },
  { relationship: 'mother', key: 'motherDetails', label: 'Mother' },
  { relationship: 'guardian', key: 'guardianDetails', label: 'Other guardian' },
] as const;

const emailSchema = Yup.string().trim().email().required();

type FamilyEmailControls = {
  formInstanceId?: string;
  relationships: FamilyRelationship[];
  requested?: FamilyRelationship;
  row: (
    relationship: FamilyRelationship,
    options?: { actionOnly?: boolean; identifyContact?: boolean }
  ) => ReactNode;
};

const FamilyEmailContext = createContext<FamilyEmailControls | null>(null);

export const useFamilyEmailControls = () => useContext(FamilyEmailContext);

export function FamilyEmailFallback() {
  const controls = useFamilyEmailControls();
  if (!controls) return null;
  return (
    <FormSectionCard title="Family" icon={GlobalIcons.family}>
      {controls.relationships.map((relationship) =>
        controls.row(relationship, { identifyContact: true })
      )}
    </FormSectionCard>
  );
}

export function StudentFamilyEmailSection({
  student,
  family,
  formInstanceId,
  onSaved,
  navigate,
  children,
}: {
  student: StudentRecordProfile;
  family?: RecordStructuredSection;
  formInstanceId?: string;
  onSaved: () => void;
  navigate?: (href: string) => void;
  children: ReactNode;
}) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [selected, setSelected] = useState<FamilyRelationship | null>(null);
  const [dismissedLink, setDismissedLink] = useState<string | null>(null);
  const [saved, setSaved] = useState<
    (Pick<RecordChange, 'id' | 'status'> & { relationship: FamilyRelationship }) | undefined
  >();
  const canCorrect =
    family?.canEdit &&
    !family.isMasked &&
    student.recordsAccess === 'Full' &&
    hasGrantedPermission(permissions, 'Students.Records.Changes.View') &&
    hasGrantedPermission(permissions, 'Students.Records.Changes.Add');
  const familyData = family?.data;
  const contacts = useMemo(
    () =>
      familyContacts.flatMap((contact) => {
        const person = familyData?.[contact.key];
        if (!person || typeof person !== 'object' || !('fullName' in person)) return [];
        const name = typeof person.fullName === 'string' ? person.fullName.trim() : '';
        const email =
          'email' in person && typeof person.email === 'string' ? person.email.trim() : '';
        return name && !emailSchema.isValidSync(email) ? [{ ...contact, name, email }] : [];
      }),
    [familyData]
  );
  const {
    currentData: pendingData,
    isError: pendingError,
    isFetching: pendingFetching,
    refetch: retryPending,
  } = useGetStudentRecordChangesQuery(
    { studentId: student.studentId, section: 'family', inProgressOnly: true, maxResultCount: 100 },
    { skip: !canCorrect || !contacts.length, refetchOnMountOrArgChange: true }
  );
  const currentRequest = useCallback(
    (relationship: FamilyRelationship) =>
      (!pendingError &&
        findFamilyEmailCorrection(pendingData?.items, student.studentId, relationship)) ||
      (saved?.relationship === relationship && saved.status !== 'Applied' ? saved : undefined),
    [pendingData, pendingError, saved, student.studentId]
  );
  const requested = params.get('correctEmail');
  const search = params.toString();
  const canLoadCorrection = Boolean(pendingData && !pendingError && !pendingFetching);
  const linkedRelationship =
    requested !== dismissedLink
      ? contacts.find(
          ({ relationship }) => relationship === requested && !currentRequest(relationship)
        )?.relationship
      : undefined;
  useEffect(() => {
    if (canCorrect && canLoadCorrection && !selected && linkedRelationship)
      setSelected(linkedRelationship);
  }, [canCorrect, canLoadCorrection, linkedRelationship, selected]);

  const target = contacts.find(({ relationship }) => relationship === selected);

  const close = () => {
    setSelected(null);
    if (requested) {
      setDismissedLink(requested);
      router.replace(recordsQueryUrl(pathname, search, { correctEmail: undefined }), {
        scroll: false,
      });
    }
  };

  const anchorRelationship =
    contacts.find(({ relationship }) => relationship === requested)?.relationship ??
    contacts[0]?.relationship;
  const row = useCallback<FamilyEmailControls['row']>(
    (relationship, options) => {
      const contact = contacts.find((item) => item.relationship === relationship);
      if (!contact) return null;
      const { email, label, name } = contact;
      const request = currentRequest(relationship);
      const reviewHref =
        request &&
        recordsQueryUrl(pathname, search, {
          view: 'history',
          correctEmail: undefined,
          reviewRequest: request.id,
        });
      return (
        <Stack
          key={relationship}
          id={relationship === anchorRelationship ? 'student-family-email' : undefined}
          spacing={0.5}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent={options?.actionOnly ? 'flex-end' : 'space-between'}
            gap={1}
            flexWrap="wrap"
          >
            {!options?.actionOnly && (
              <Stack direction="row" alignItems="center" gap={1} sx={{ minWidth: 0 }}>
                <Iconify
                  icon={GlobalIcons.email}
                  width={18}
                  sx={{ color: 'text.secondary', flexShrink: 0 }}
                />
                <Box sx={{ overflowWrap: 'anywhere' }}>
                  {options?.identifyContact && (
                    <Typography variant="subtitle2">
                      {label} · {name}
                    </Typography>
                  )}
                  <Stack direction="row" gap={1} flexWrap="wrap" alignItems="baseline">
                    <Typography variant="subtitle2">Email</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {email ? `Invalid email: ${email}` : 'Not provided'}
                    </Typography>
                  </Stack>
                </Box>
              </Stack>
            )}
            {reviewHref ? (
              <Button
                size="small"
                color="inherit"
                component={RouterLink}
                aria-label={`View email correction for ${label}`}
                href={reviewHref}
                onClick={(event) => {
                  if (!navigate || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
                    return;
                  event.preventDefault();
                  navigate(reviewHref);
                }}
              >
                View request
              </Button>
            ) : (
              <Button
                type="button"
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<Iconify icon={email ? GlobalIcons.edit : GlobalIcons.addIcon} />}
                aria-label={`${email ? 'Correct' : 'Add'} email for ${label}`}
                disabled={!canLoadCorrection}
                onClick={() => setSelected(relationship)}
              >
                {email ? 'Correct email' : 'Add email'}
              </Button>
            )}
          </Stack>
          {relationship === anchorRelationship && pendingError && (
            <StudentFeedback
              notificationKey="STU-0950"
              presentation="persistent"
              severity="warning"
              action={
                <Button size="small" color="inherit" onClick={() => retryPending()}>
                  Retry
                </Button>
              }
            >
              Pending email corrections could not be checked.
            </StudentFeedback>
          )}
        </Stack>
      );
    },
    [
      anchorRelationship,
      canLoadCorrection,
      contacts,
      currentRequest,
      navigate,
      pathname,
      pendingError,
      retryPending,
      search,
    ]
  );
  const controls = useMemo<FamilyEmailControls | null>(
    () =>
      canCorrect && contacts.length
        ? {
            formInstanceId,
            relationships: contacts.map(({ relationship }) => relationship),
            requested: contacts.find(({ relationship }) => relationship === requested)
              ?.relationship,
            row,
          }
        : null,
    [canCorrect, contacts, formInstanceId, requested, row]
  );

  return (
    <FamilyEmailContext.Provider value={controls}>
      {children}
      {canCorrect && target && (
        <GuardianProfileEmailDialog
          key={target.relationship}
          studentId={student.studentId}
          relationship={target.relationship}
          caseLabel={[student.firstName, student.middleName, student.lastName]
            .filter(Boolean)
            .join(' ')}
          onClose={close}
          onSaved={(change) => {
            setSaved({ ...change, relationship: target.relationship });
            onSaved();
          }}
        />
      )}
    </FamilyEmailContext.Provider>
  );
}
