
import Link from 'next/link';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Button, Typography, Link as MuiLink } from '@mui/material';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';

import { getAcademicSettingRows } from '../insights/components/academic-settings-data';

import type { AcademicInsightsDisplayArea } from '../insights/academic-insights-model';

const groups = [
  { key: 'curriculum', label: 'Curriculum', icon: GlobalIcons.notebook },
  { key: 'timetable', label: 'Timetable', icon: GlobalIcons.clock },
  { key: 'homework', label: 'Homework & Assignment', icon: GlobalIcons.documentIcon },
  { key: 'examination', label: 'Examination', icon: GlobalIcons.rubricFile },
];

export function AcademicDesignSettings({ entry, showActions = false }: { entry: AcademicInsightsDisplayArea; showActions?: boolean }) {
  const rows = getAcademicSettingRows(entry.section, entry.links);
  return <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: {
    xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', xl: showActions ? 'repeat(2, minmax(0, 1fr))' : 'repeat(4, minmax(0, 1fr))',
  } }}>
    {groups.map((group) => {
      const settings = rows.filter((row) => row.group === group.key).sort((a, b) =>
        group.key === 'timetable' ? Number(b.key === 'lecture-slots') - Number(a.key === 'lecture-slots') : 0);
      if (!settings.length) return null;
      return <Box component="section" aria-label={group.label} key={group.key}
        sx={{ minWidth: 0, border: '1px solid', borderColor: 'divider', borderRadius: 1, overflow: 'hidden' }}>
        <Stack direction="row" alignItems="center" gap={1}
          sx={{ px: 1.5, py: 1.25, bgcolor: 'background.neutral', borderBottom: '1px solid', borderColor: 'divider' }}>
          <Iconify icon={group.icon} width={18} aria-hidden sx={{ color: 'text.secondary' }} />
          <Typography component="h3" variant="subtitle2">{group.label}</Typography>
          {showActions && <InfoTooltipIcon compact nearIcon title={`Permitted ${group.label.toLowerCase()} setup record checks.`} label={`${group.label} settings information`} />}
        </Stack>
        <Stack component="ul" aria-label={`${group.label} settings`} spacing={0} sx={{ m: 0, px: 1.5, py: 0.5, listStyle: 'none' }}>
          {settings.map((row) => <Stack component="li" key={row.key} direction="row" alignItems="center" justifyContent="space-between"
            gap={1} sx={{ py: 1, minWidth: 0, borderBottom: '1px solid', borderColor: 'divider', flexWrap: 'wrap', '&:last-child': { borderBottom: 0 } }}>
            {row.href && !showActions ? <MuiLink component={Link} href={row.href} variant="caption" color="inherit" underline="hover"
              sx={{ overflowWrap: 'anywhere', minWidth: 0 }}>{row.label}</MuiLink>
              : <Typography variant={showActions ? 'subtitle2' : 'caption'} color="text.primary" sx={{ overflowWrap: 'anywhere' }}>{row.label}</Typography>}
            <Stack direction="row" gap={0.5} alignItems="center" sx={{ ml: 'auto', flexWrap: 'wrap' }}>
            <Label color={row.status === 'configured' ? 'success' : row.status === 'empty' ? 'warning' : row.status === 'context-required' ? 'info' : 'default'}>
              {row.status === 'configured' ? 'Records available' : row.status === 'empty' ? 'No records' : row.status === 'context-required' ? 'Class needed' : 'Unavailable'}
            </Label>
            {showActions && row.href && <Button component={Link} href={row.href} size="small" variant="text"
              endIcon={<Iconify icon={GlobalIcons.arrowRight} width={16} />} aria-label={`Open ${row.label}`}>Open</Button>}
            </Stack>
          </Stack>)}
        </Stack>
      </Box>;
    })}
  </Box>;
}
