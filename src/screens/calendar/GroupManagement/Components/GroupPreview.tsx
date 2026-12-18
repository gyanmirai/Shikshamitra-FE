import type { GroupAudiencePreview } from 'src/redux/calendar/GroupManagement/groupManagementApi';

import { GlobalIcons } from 'src/utils/icons';
import { sanitizeHtml } from 'src/utils/sanitize-html';
import { fNumber } from 'src/utils/format-number';
import { DetailField } from 'src/components/detail-view';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Alert, Stack, Typography } from '@mui/material';

import {
  GroupAudienceRulesReview,
  type GroupAudienceRulesReviewProps,
} from './GroupAudienceRulesReview';

export type GroupPreviewLayout = 'compact' | 'overview' | 'linear' | 'split' | 'byAudience';

const ruleLayouts = {
  compact: 'compact',
  overview: 'paired',
  linear: 'linear',
  split: 'linear',
  byAudience: 'columns',
} as const;

interface GroupPreviewProps extends Omit<GroupAudienceRulesReviewProps, 'layout'> {
  name: string;
  description?: string | null;
  audience?: GroupAudiencePreview;
  layout?: GroupPreviewLayout;
}

function AudienceSummary({ audience }: { audience: GroupAudiencePreview }) {
  const metrics = [
    { label: 'Total members', value: audience.memberCount },
    { label: 'Students', value: audience.studentCount },
    { label: 'Employees', value: audience.employeeCount },
    { label: 'Direct members', value: audience.directMemberCount },
  ];

  return (
    <FormSectionCard
      title="Audience"
      aria-label="Audience"
      icon={GlobalIcons.family}
      descriptionTooltip="The total counts each included person once."
      sx={{ containerType: 'inline-size' }}
    >
      <Box
        aria-label="Audience counts"
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          '@container (min-width: 440px)': {
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          },
        }}
      >
        {metrics.map(({ label, value }, index) => (
          <Stack
            key={label}
            role="group"
            aria-label={label}
            spacing={0.25}
            sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
          >
            <Typography variant="caption" color="text.secondary">
              {label}
            </Typography>
            <Typography
              variant="h5"
              component="div"
              color={index === 0 ? 'primary.main' : 'text.primary'}
              sx={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fNumber(value, { maximumFractionDigits: 0 })}
            </Typography>
          </Stack>
        ))}
      </Box>
      {audience.directMemberCount > 0 && (
        <Typography variant="caption" color="text.secondary">
          Direct members are included in the student and employee totals.
        </Typography>
      )}
      {audience.memberCount === 0 && (
        <Alert severity="info">
          No one matches the current rules. This group can gain members when records change.
        </Alert>
      )}
    </FormSectionCard>
  );
}

export function GroupPreview({
  name,
  description,
  audience,
  layout = 'compact',
  ...rules
}: GroupPreviewProps) {
  const summary = (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr)',
        gap: 2,
        alignItems: 'start',
        ...(layout === 'compact' && {
          '@container (min-width: 760px)': {
            gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 3fr)',
          },
        }),
      }}
    >
      <FormSectionCard
        title="General Information"
        aria-label="General Information"
        icon={GlobalIcons.notebook}
        descriptionTooltip="Review the group name and description before submitting."
        sx={{ containerType: 'inline-size' }}
      >
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr)',
            gap: 2,
            '@container (min-width: 440px)': {
              gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 2fr)',
            },
          }}
        >
          <DetailField label="Group name" labelAppearance="standard" value={name} />
          <DetailField
            label="Description"
            labelAppearance="standard"
            value={
              description ? (
                <Box
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(description) }}
                  sx={{
                    overflowWrap: 'anywhere',
                    '& p': { m: 0 },
                    '& img': { maxWidth: '100%', height: 'auto' },
                    '& table': { maxWidth: '100%', tableLayout: 'fixed' },
                    '& pre': { whiteSpace: 'pre-wrap' },
                  }}
                />
              ) : undefined
            }
          />
        </Box>
      </FormSectionCard>
      {audience && <AudienceSummary audience={audience} />}
    </Box>
  );

  return (
    <Box
      sx={{
        containerType: 'inline-size',
        minWidth: 0,
        '& .MuiCard-root': { minWidth: 0, boxShadow: 'none', bgcolor: 'background.paper' },
      }}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr)',
          gap: 2,
          alignItems: 'start',
          ...(layout === 'split' && {
            '@container (min-width: 760px)': {
              gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 3fr)',
            },
          }),
        }}
      >
        {summary}
        <GroupAudienceRulesReview {...rules} layout={ruleLayouts[layout]} />
      </Box>
    </Box>
  );
}
