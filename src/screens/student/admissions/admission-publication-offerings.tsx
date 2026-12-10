import type {
  ImpactOffering,
  AdmissionVersionPopulation,
} from 'src/redux/student/admissions/admission-publication-api';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { FormSectionCard } from 'src/components/form-section-card';
import {
  Box,
  Stack,
  Table,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  Typography,
  TableContainer,
} from '@mui/material';

type Props = {
  offerings: ImpactOffering[];
  version: number;
  updatesProfile?: boolean;
};

const classOrder = new Intl.Collator(undefined, { numeric: true });

function savedCohorts(offering: ImpactOffering): AdmissionVersionPopulation[] {
  if (offering.versionCounts?.length) return offering.versionCounts;
  const { inquiryCount, inProgressCount, finalizedCount } = offering;
  return [
    {
      version: inquiryCount || inProgressCount || finalizedCount ? null : offering.previousVersion,
      inquiryCount,
      inProgressCount,
      finalizedCount,
    },
  ];
}

function NewIntake({
  offering,
  version,
  updatesProfile,
}: { offering: ImpactOffering } & Pick<Props, 'version' | 'updatesProfile'>) {
  if (offering.isClosed) {
    return (
      <Typography variant="body2" color="text.secondary">
        {updatesProfile === undefined
          ? `v${offering.previousVersion} retained`
          : updatesProfile
            ? `Profiles use v${version}`
            : 'Closed to intake'}
      </Typography>
    );
  }
  return (
    <Stack alignItems="center" spacing={0.25}>
      <Label>v{version}</Label>
      {!offering.isActive && (
        <Typography variant="caption" color="text.secondary">
          When active
        </Typography>
      )}
    </Stack>
  );
}

export function AdmissionPublicationOfferings({ offerings, version, updatesProfile }: Props) {
  const cohorts = [...offerings]
    .sort((left, right) => classOrder.compare(left.name, right.name))
    .map((offering) => ({ offering, counts: savedCohorts(offering) }));
  const versions = new Set(cohorts.flatMap(({ counts }) => counts.map((row) => row.version)));
  const [soleVersion] = versions;

  return (
    <FormSectionCard
      title={`${offerings.length} linked ${offerings.length === 1 ? 'offering' : 'offerings'}`}
      icon={GlobalIcons.family}
      description="See versions and counts by class."
      collapsible
      defaultExpanded={false}
      actionFullWidthOnMobile
      toggleLabels={{ expand: 'View class breakdown', collapse: 'Hide class breakdown' }}
      contentSpacing={1}
    >
      <Typography variant="caption" color="text.secondary">
        {versions.size === 1 && soleVersion != null
          ? `Counts below are for Version ${soleVersion}.`
          : 'Counts are grouped by each saved version.'}
      </Typography>
      <TableContainer
        sx={{ overflowX: 'auto' }}
        tabIndex={0}
        role="region"
        aria-label="Linked offering counts"
      >
        <Table
          size="small"
          aria-label="Class breakdown"
          sx={{
            minWidth: 600,
            '& .MuiTableCell-root': { py: 0.5, px: 1.25 },
            '& .MuiTableCell-head': { bgcolor: 'background.neutral', color: 'text.primary' },
            '& .MuiTableCell-body': { borderColor: 'divider', borderBottomStyle: 'solid' },
          }}
        >
          <TableHead>
            <TableRow>
              <TableCell scope="col">Class</TableCell>
              {['Existing version', 'New applicants', 'Inquiries', 'In progress', 'Admitted'].map(
                (label) => (
                  <TableCell key={label} scope="col" align="center">
                    {label}
                  </TableCell>
                )
              )}
            </TableRow>
          </TableHead>
          <TableBody>
            {cohorts.flatMap(({ offering, counts }) =>
              counts.map((row, index) => (
                <TableRow key={`${offering.id}-${row.version ?? 'unverified'}`}>
                  {index === 0 && (
                    <TableCell component="th" scope="row" rowSpan={counts.length}>
                      <Box sx={{ overflowWrap: 'anywhere' }}>{offering.name}</Box>
                      {(offering.isClosed || !offering.isActive) && (
                        <Typography variant="caption" color="text.secondary">
                          {offering.isClosed ? 'Closed' : 'Inactive'}
                        </Typography>
                      )}
                    </TableCell>
                  )}
                  <TableCell align="center">
                    {row.version == null ? 'Unverified' : `v${row.version}`}
                  </TableCell>
                  {index === 0 && (
                    <TableCell align="center" rowSpan={counts.length}>
                      <NewIntake
                        offering={offering}
                        version={version}
                        updatesProfile={updatesProfile}
                      />
                    </TableCell>
                  )}
                  <TableCell align="center">{row.inquiryCount}</TableCell>
                  <TableCell align="center">{row.inProgressCount}</TableCell>
                  <TableCell align="center">{row.finalizedCount}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </FormSectionCard>
  );
}
