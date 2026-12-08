import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions';
import type { StudentDirectoryItem } from 'src/redux/student/records/student-records-types';

import { Link, Stack } from '@mui/material';
import { Label } from 'src/components/label';
import { RouterLink } from 'src/routes/components';
import { formatStudentName } from 'src/utils/format-student-name';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

import StudentPhotoAvatar from '../components/student-photo-avatar';
import {
  lifecycleStatusOptions,
  pendingDetailsStatusOption,
} from './student-directory-column-filters';

export const directoryStudentName = (student: StudentDirectoryItem) =>
  formatStudentName(student.firstName, student.middleName, student.lastName) ||
  'Restricted identity';

export type DirectoryRowActions = (row: StudentDirectoryItem) => AdaptiveThreeDotsAction[];

type Options = {
  profileHref: (studentId: string, pendingDetails?: boolean) => string;
  rowActions?: DirectoryRowActions;
  compact?: boolean;
  canFilterPendingDetails: boolean;
};

export const buildDirectoryColumns = ({
  profileHref,
  rowActions,
  compact = false,
  canFilterPendingDetails,
}: Options): IColumn[] => [
  {
    id: 'name',
    label: 'Student',
    align: 'left',
    minWidth: compact ? 136 : 200,
    width: compact ? 136 : undefined,
    cellSx: compact ? { px: 1 } : undefined,
    headerSx: compact ? { px: 1 } : undefined,
    isSort: true,
    isFilter: true,
    filterType: 'string',
    render: (_value, row) => (
      <Stack direction="row" spacing={1} alignItems="center">
        <StudentPhotoAvatar
          studentId={row.studentId}
          hasPhoto={!compact && row.hasPhoto && !row.maskedFields?.includes('Identity')}
          alt={directoryStudentName(row as StudentDirectoryItem)}
          lazy
          showPhotoSkeleton={!compact}
          sx={{
            display: compact ? 'none' : 'flex',
            width: 32,
            height: 32,
            bgcolor: 'background.neutral',
            color: 'text.secondary',
            fontSize: 12,
          }}
        >
          {[row.firstName, row.lastName]
            .filter(Boolean)
            .map((name) => String(name).charAt(0))
            .join('')
            .slice(0, 2) || '—'}
        </StudentPhotoAvatar>
        <Link
          component={RouterLink}
          href={profileHref(row.studentId)}
          color="inherit"
          underline="hover"
          sx={{ typography: 'body2', fontWeight: 'fontWeightSemiBold', overflowWrap: 'anywhere' }}
        >
          {directoryStudentName(row as StudentDirectoryItem)}
        </Link>
      </Stack>
    ),
  },
  {
    id: 'grNumber',
    label: 'GR number',
    align: 'left',
    minWidth: 120,
    isSort: true,
    isFilter: true,
    filterType: 'string',
    render: (value, row) => value || (row.grNo ?? '—'),
  },
  {
    id: 'classDivision',
    label: 'Class / Division',
    align: 'left',
    minWidth: 150,
    isSort: false,
    isFilter: true,
    filterType: 'string',
  },
  {
    id: 'rollNo',
    label: 'Roll number',
    align: 'left',
    minWidth: 100,
    isSort: false,
    isFilter: true,
    filterType: 'number',
    render: (value) => value ?? '—',
  },
  {
    id: 'status',
    label: 'Status',
    align: 'left',
    minWidth: compact ? 112 : 124,
    width: compact ? 112 : 124,
    cellSx: compact ? { px: 1 } : undefined,
    headerSx: compact ? { px: 1 } : undefined,
    isSort: false,
    isFilter: true,
    filterType: 'enum',
    enumOptions: canFilterPendingDetails
      ? [...lifecycleStatusOptions, pendingDetailsStatusOption]
      : lifecycleStatusOptions,
    sticky: true,
    stickyPosition: 'right',
    render: (value, row) => {
      const student = row as StudentDirectoryItem;
      const active = value === 6 || value === 'Enrolled' || value === 'Active';
      const status = active
        ? 'Active'
        : typeof value === 'number'
          ? ({ 7: 'Inactive', 8: 'Left' }[value] ?? 'Unknown')
          : value || 'Unknown';
      return (
        <Stack spacing={0.5} alignItems="flex-start">
          <Label color={active ? 'success' : 'default'}>{status}</Label>
          {active && (student.pendingDetailsCount ?? 0) > 0 && (
            <Link
              component={RouterLink}
              href={profileHref(student.studentId, true)}
              prefetch={false}
              aria-label={`${pendingDetailsStatusOption.label} for ${directoryStudentName(student)}`}
              color="inherit"
              underline="none"
              sx={{ '&:hover, &:focus-visible': { textDecoration: 'underline' } }}
            >
              <Label color="warning">{pendingDetailsStatusOption.label}</Label>
            </Link>
          )}
        </Stack>
      );
    },
  },
  {
    id: 'actions',
    label: 'Actions',
    isSort: false,
    isFilter: false,
    align: 'left',
    minWidth: compact ? 160 : 144,
    width: compact ? 160 : 144,
    cellSx: compact ? { px: 1 } : undefined,
    headerSx: compact ? { px: 1 } : undefined,
    sticky: true,
    stickyPosition: 'right',
    excludeFromExport: true,
    render: (_value, row) => {
      const actions = rowActions?.(row as StudentDirectoryItem) ?? [];
      return (
        <AdaptiveThreeDotsActions
          actions={actions}
          moreLabel={`More actions for ${directoryStudentName(row as StudentDirectoryItem)}`}
          moreTooltip="More actions"
          directActionLimit={2}
          collapseOnOverflow={false}
          placement="right-top"
          sx={{
            justifyContent: 'flex-start',
            gap: { xs: 0.5, sm: 1 },
            '& .MuiIconButton-root': {
              width: { xs: 44, sm: 30 },
              height: { xs: 44, sm: 30 },
            },
          }}
        />
      );
    },
  },
];
