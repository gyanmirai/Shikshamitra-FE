import { useId, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { sanitizeHtml } from 'src/utils/sanitize-html';
import { formatNumber } from 'src/utils/formate_number';
import { CustomTabs } from 'src/components/custom-tabs';
import { FormSectionCard } from 'src/components/form-section-card';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { useGetGroupByIdQuery } from 'src/redux/calendar/GroupManagement/groupManagementApi';
import { Box, Tab, Alert, Stack, Avatar, Button, Drawer, Skeleton, IconButton, Typography } from '@mui/material';

import { GroupAudienceTable, GroupDirectMembersTable } from './GroupAudienceTable';
import { GroupInclusionRules, useGroupInclusionConditions } from './GroupInclusionRules';

import type { IGroup } from './type';

const TABS = [
  { value: 'audience', label: 'All Audience', icon: GlobalIcons.family },
  { value: 'direct', label: 'Direct Members', icon: GlobalIcons.studentProfile },
] as const;

type DetailsTab = (typeof TABS)[number]['value'];

function GroupDetailContent({ group }: { group: IGroup }) {
  const tabId = useId();
  const [tab, setTab] = useState<DetailsTab>('audience');
  const { ruleLabels, ...conditions } = useGroupInclusionConditions(group);
  const studentCount = group.studentCount ?? group.nameBased?.students?.length ?? 0;
  const employeeCount = group.employeeCount ?? group.nameBased?.employees?.length ?? 0;

  return (
    <Stack spacing={1.5}>
      <FormSectionCard
        title="Audience Summary"
        titleTypographyProps={{ component: 'h3' }}
        icon={GlobalIcons.family}
        iconSize={16}
        iconContainerSize={28}
        descriptionTooltip="Group-wide totals for students and employees. Search and filters in the roster do not change these totals."
        contentSpacing={1}
      >
        <Box
          component="dl"
          sx={{
            m: 0,
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            '& > :not(:first-of-type)': { borderLeft: 1, borderColor: 'divider', pl: { xs: 1, sm: 2 } },
          }}
        >
          {[
            { label: 'Total audience', count: group.memberCount ?? studentCount + employeeCount },
            { label: 'Students', count: studentCount },
            { label: 'Employees', count: employeeCount },
          ].map(({ label, count }) => (
            <Stack key={label} spacing={0.25} component="div">
              <Typography component="dt" variant="caption" color="text.secondary">
                {label}
              </Typography>
              <Typography
                component="dd"
                variant="h6"
                sx={{ m: 0, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}
              >
                {formatNumber(count)}
              </Typography>
            </Stack>
          ))}
        </Box>
        {group.description && (
          <Box
            sx={{ typography: 'body2', color: 'text.secondary', overflowWrap: 'anywhere', '& p': { m: 0 } }}
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(group.description) }}
          />
        )}
      </FormSectionCard>

      <GroupInclusionRules group={group} {...conditions} />

      <Box sx={{ minWidth: 0 }}>
        <CustomTabs
          value={tab}
          onChange={(_, value: DetailsTab) => setTab(value)}
          variant="scrollable"
          scrollButtons="auto"
          guardUnsavedChanges={false}
          aria-label="Group membership"
          sx={{ border: 1, borderColor: 'divider', borderRadius: 2, mb: 1 }}
        >
          {TABS.map(({ value, label, icon }) => (
            <Tab
              key={value}
              id={[tabId, 'tab', value].join('-')}
              aria-controls={[tabId, 'panel', value].join('-')}
              value={value}
              label={label}
              icon={<Iconify icon={icon} width={18} />}
              iconPosition="start"
            />
          ))}
        </CustomTabs>
        <Box
          id={[tabId, 'panel', 'audience'].join('-')}
          aria-labelledby={[tabId, 'tab', 'audience'].join('-')}
          role="tabpanel"
          hidden={tab !== 'audience'}
        >
          <GroupAudienceTable groupId={group.id} ruleLabels={ruleLabels} active={tab === 'audience'} />
        </Box>
        <Box
          id={[tabId, 'panel', 'direct'].join('-')}
          aria-labelledby={[tabId, 'tab', 'direct'].join('-')}
          role="tabpanel"
          hidden={tab !== 'direct'}
        >
          {tab === 'direct' && <GroupDirectMembersTable selection={group.nameBased} />}
        </Box>
      </Box>
    </Stack>
  );
}

export default function GroupDetailsDrawer({
  group,
  onClose,
}: {
  group: IGroup;
  onClose: () => void;
}) {
  const titleId = useId();
  const { currentData, isFetching, error, refetch } = useGetGroupByIdQuery(
    { id: group.id },
    { refetchOnMountOrArgChange: true }
  );
  const title = currentData?.name || group.name;
  const permissionError = error && 'status' in error && [401, 403].includes(Number(error.status));

  return (
    <Drawer
      open
      anchor="right"
      onClose={onClose}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': titleId,
          sx: {
            width: { xs: '100%', sm: 'min(800px, 94vw)' },
            maxWidth: '100%',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          },
        },
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        spacing={1.25}
        sx={{ px: { xs: 2, sm: 3 }, py: 2, flexShrink: 0, borderBottom: 1, borderColor: 'divider' }}
      >
        <Avatar variant="rounded" sx={{ bgcolor: 'primary.lighter', color: 'primary.dark' }}>
          <Iconify icon={GlobalIcons.family} width={22} />
        </Avatar>
        <Stack sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary">Group Details</Typography>
          <Stack direction="row" alignItems="center" gap={0.5} flexWrap="wrap">
            <Typography id={titleId} component="h2" variant="h6" sx={{ overflowWrap: 'anywhere' }}>
              {title}
            </Typography>
            <InfoTooltipIcon
              compact
              title="Review how membership is determined and who is included in this group."
              label="Group details information"
            />
          </Stack>
        </Stack>
        <IconButton aria-label="Close group details" onClick={onClose}>
          <Iconify icon={GlobalIcons.cancel} width={22} />
        </IconButton>
      </Stack>

      <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto', px: { xs: 2, sm: 3 }, py: 2 }}>
        {isFetching && !currentData ? (
          <Stack spacing={1.5} aria-label="Loading group details" aria-busy="true">
            <Skeleton variant="rounded" height={100} />
            <Skeleton variant="rounded" height={76} />
            <Skeleton variant="rounded" height={220} />
          </Stack>
        ) : currentData && !permissionError ? (
          <GroupDetailContent key={currentData.id} group={currentData} />
        ) : (
          <Alert
            severity={permissionError ? 'warning' : 'error'}
            action={permissionError ? undefined : <Button color="inherit" size="small" onClick={refetch}>Retry</Button>}
          >
            {permissionError ? 'You do not have access to these group details.' : 'Unable to load group details.'}
          </Alert>
        )}
      </Box>
    </Drawer>
  );
}
