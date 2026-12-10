'use client';

import type { AdmissionFormPurpose } from 'src/redux/student/admissions/admission-forms-api';
import type {
  AdmissionPublicationImpact,
  AdmissionPublicationTarget,
} from 'src/redux/student/admissions/admission-publication-api';

import { useRef, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { ReviewChanges } from 'src/components/change-review/review-changes';
import { ImpactOverview } from 'src/components/change-review/impact-overview';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  Alert,
  Stack,
  Button,
  Skeleton,
  AlertTitle,
  Typography,
  DialogActions,
} from '@mui/material';
import {
  useApplyAdmissionVersionMutation,
  useGetAdmissionPublicationImpactQuery,
} from 'src/redux/student/admissions/admission-publication-api';

import { AdmissionPublicationAudience } from './admission-publication-audience';
import { AdmissionPublicationOfferings } from './admission-publication-offerings';

type Props = AdmissionPublicationTarget & {
  name: string;
  formPurpose?: AdmissionFormPurpose;
  onClose: () => void;
  onApplied?: () => void;
};

function buildOutcomes(impact: AdmissionPublicationImpact, updatesProfile?: boolean) {
  const ongoingVersions = new Set(
    impact.offerings.flatMap((offering) => {
      if (!offering.versionCounts?.length && (offering.inquiryCount || offering.inProgressCount))
        return [null];
      return (offering.versionCounts ?? [])
        .filter((row) => row.inquiryCount > 0 || row.inProgressCount > 0)
        .map((row) => row.version);
    })
  );
  const [ongoingVersion] = ongoingVersions;
  const ongoingDescription =
    ongoingVersions.size === 1 && ongoingVersion != null
      ? `Continue on v${ongoingVersion}`
      : 'Continue on their assigned versions.';
  let newDescription = `Start on v${impact.version}`;
  let newDetail = 'In open, active offerings.';
  if (impact.offerings.length === 0) {
    newDescription = `v${impact.version} is available for future offerings.`;
    newDetail = '';
  } else if (impact.offerings.every((row) => row.isClosed || !row.isActive)) {
    newDescription = 'No intake on the linked offerings.';
    newDetail = '';
  }
  return [
    {
      title: 'New applicants',
      icon: 'mdi:account-plus-outline',
      description: newDescription,
      detail: newDetail,
    },
    { title: 'In progress', icon: 'mdi:clock-outline', description: ongoingDescription },
    {
      title: 'Admitted students',
      icon: 'mdi:school-outline',
      description:
        updatesProfile === undefined
          ? 'Original submissions stay in History.'
          : updatesProfile
            ? 'Missing required details show as Pending.'
            : 'Keep their current Details.',
      detail: updatesProfile ? 'Original submissions stay in History.' : undefined,
    },
  ];
}

export function AdmissionPublicationReview({
  kind,
  draftId,
  name,
  formPurpose,
  onClose,
  onApplied,
}: Props) {
  const canChooseAudience = kind === 'forms' && formPurpose === 1;
  const [includeAdmitted, setIncludeAdmitted] = useState(false);
  const updatesProfile = canChooseAudience ? includeAdmitted : undefined;
  const query = useGetAdmissionPublicationImpactQuery(
    { kind, draftId },
    { refetchOnMountOrArgChange: true }
  );
  const [apply, mutation] = useApplyAdmissionVersionMutation();
  const applying = useRef(false);
  const [refreshing, setRefreshing] = useState(false);
  const busy = mutation.isLoading || refreshing;
  const loading = query.isLoading || query.isFetching || refreshing;
  const impact =
    !loading && !query.isError && query.currentData?.draftId === draftId
      ? query.currentData
      : undefined;
  const forbidden = (query.error as { status?: number } | undefined)?.status === 403;
  const previousVersions = new Set(
    impact?.offerings
      .filter((row) => !row.isClosed || canChooseAudience)
      .map((row) => row.previousVersion)
  );
  const [previousVersion] = previousVersions;
  const versionSubtitle =
    impact &&
    (previousVersions.size === 1 && previousVersion != null
      ? `Version ${previousVersion} → ${impact.version}`
      : `Version ${impact.version}`);
  const blockers = impact
    ? [
        ...impact.blockingReasons,
        ...impact.offerings.flatMap((offering) =>
          offering.blockingReasons.map((reason) => `${offering.name} — ${reason}`)
        ),
      ]
    : [];
  const blocked = !impact || !impact.concurrencyStamp || !impact.reviewToken || blockers.length > 0;
  const confirm = async () => {
    if (blocked || !impact || applying.current) return;
    applying.current = true;
    try {
      await apply({
        kind,
        draftId,
        reviewToken: impact.reviewToken,
        concurrencyStamp: impact.concurrencyStamp,
        ...(canChooseAudience ? { updateAdmittedStudentDetails: includeAdmitted } : {}),
      }).unwrap();
      shikshaMitraToast.success({ message: `Version ${impact.version} published.` });
      onClose();
      onApplied?.();
    } catch (error) {
      shikshaMitraToast.error({
        message:
          parseApiProblemDetail(error).detail ||
          'Unable to apply this version. Review its current impact.',
      });
      setRefreshing(true);
      try {
        await query.refetch().unwrap();
      } catch {
        /* The query error state owns retry. */
      } finally {
        setRefreshing(false);
      }
    } finally {
      applying.current = false;
    }
  };
  return (
    <CustomDialog
      open
      title={
        <>
          {kind === 'forms' ? 'Review form update' : 'Review stage update'}
          <Typography
            component="span"
            display="block"
            variant="body2"
            color="text.secondary"
            sx={{ overflowWrap: 'anywhere' }}
          >
            {name}
            {versionSubtitle && ` · ${versionSubtitle}`}
          </Typography>
        </>
      }
      maxWidth="lg"
      sx={{ backgroundImage: 'none' }}
      headerSx={{ boxShadow: 'none', borderBottom: 1, borderColor: 'divider', py: 1.5 }}
      handleClose={onClose}
      disableClose={busy}
      hasForm={false}
      hasUnsavedChanges={false}
    >
      <DialogScrollContent>
        <Stack spacing={1.5} aria-busy={loading}>
          {loading && (
            <Stack spacing={1.5} aria-label="Loading publication review" role="status">
              <Skeleton variant="rounded" height={112} />
              <Skeleton variant="rounded" height={56} />
              <Skeleton variant="rounded" height={104} />
            </Stack>
          )}
          {!loading && forbidden && (
            <Alert severity="warning">
              You do not have permission to apply this update to every linked offering.
            </Alert>
          )}
          {!loading && !impact && !forbidden && (
            <Alert
              severity="error"
              action={
                <Button
                  size="small"
                  color="inherit"
                  startIcon={<Iconify icon={GlobalIcons.refresh} />}
                  onClick={() => query.refetch()}
                >
                  Retry
                </Button>
              }
            >
              Unable to load this review.
            </Alert>
          )}
          {impact && (
            <>
              {blockers.length > 0 && (
                <Alert severity="error">
                  <AlertTitle>Resolve these issues before applying</AlertTitle>
                  <Stack spacing={0.5}>
                    {Array.from(new Set(blockers)).map((reason) => (
                      <Typography key={reason} variant="body2">
                        {reason}
                      </Typography>
                    ))}
                  </Stack>
                </Alert>
              )}
              {canChooseAudience && (impact.offerings.length > 0 || blockers.length === 0) && (
                <AdmissionPublicationAudience
                  version={impact.version}
                  includeAdmitted={includeAdmitted}
                  disabled={busy}
                  onChange={setIncludeAdmitted}
                />
              )}
              {(impact.offerings.length > 0 || blockers.length === 0) && (
                <ImpactOverview outcomes={buildOutcomes(impact, updatesProfile)} />
              )}
              {impact.offerings.length > 0 ? (
                <AdmissionPublicationOfferings
                  offerings={impact.offerings}
                  version={impact.version}
                  updatesProfile={updatesProfile}
                />
              ) : (
                blockers.length === 0 && (
                  <Typography variant="body2" color="text.secondary">
                    No offerings are linked.
                  </Typography>
                )
              )}
              <ReviewChanges
                changes={impact.changes}
                itemHeading={kind === 'forms' ? 'Field' : 'Stage or setting'}
                detailsHeading={kind === 'forms' ? 'Field settings' : 'Details'}
              />
            </>
          )}
        </Stack>
      </DialogScrollContent>
      <DialogActions sx={{ borderTop: 1, borderColor: 'divider', px: 2, py: 1.25 }}>
        <Button
          size="small"
          variant="outlined"
          color="inherit"
          disabled={busy}
          onClick={onClose}
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          Cancel
        </Button>
        <Button
          size="small"
          variant="contained"
          color="inherit"
          disabled={Boolean(blocked) || busy}
          loading={mutation.isLoading}
          startIcon={<Iconify icon={GlobalIcons.publish} />}
          onClick={confirm}
        >
          Save and apply
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
