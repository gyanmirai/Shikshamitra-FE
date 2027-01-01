import type { MouseEventHandler } from 'react';
import type { AvatarProps } from '@mui/material/Avatar';
import type { PeopleSearchMatch } from 'src/redux/people-search-api';

import Box from '@mui/material/Box';
import Avatar from '@mui/material/Avatar';
import { hrPaths } from 'src/constants/hr-menus';
import { Iconify } from 'src/components/iconify';
import Typography from '@mui/material/Typography';
import { RouterLink } from 'src/routes/components';
import { studentPaths } from 'src/constants/student-menu';
import ListItemButton from '@mui/material/ListItemButton';
import { useEmployeePhoto } from 'src/screens/hr/employee/use-employee-photo';
import StudentPhotoAvatar from 'src/screens/student/components/student-photo-avatar';

export type MatchGroup = 'students' | 'staff';
export type PeopleSearchGroup = { key: MatchGroup; label: string; items: PeopleSearchMatch[] };

type Props = {
  groups: readonly PeopleSearchGroup[];
  onSelect: MouseEventHandler<HTMLAnchorElement>;
};

const getDetails = (match: PeopleSearchMatch, group: MatchGroup) =>
  (group === 'students'
    ? [
        [match.standardName, match.divisionName].filter(Boolean).join(' · '),
        match.identifier && `GR ${match.identifier}`,
        match.boardName,
        match.academicYearName,
      ]
    : [match.jobTitle || match.department, match.identifier]
  ).filter(Boolean);

function profileHref(match: PeopleSearchMatch, group: MatchGroup) {
  const staff = group === 'staff';
  const params = new URLSearchParams(staff ? { employee: match.id } : { student: match.id });
  return `${staff ? hrPaths.employee.list : studentPaths.records.studentList}?${params}`;
}

function StaffPhotoAvatar({ employeeId, ...props }: AvatarProps & { employeeId: string }) {
  const photo = useEmployeePhoto(employeeId, true);
  return <Avatar {...props} src={photo.url} />;
}

function ResultAvatar({ match, group }: { match: PeopleSearchMatch; group: MatchGroup }) {
  const props: AvatarProps = {
    alt: '',
    'aria-hidden': true,
    sx: {
      width: 32,
      height: 32,
      fontSize: 12,
      fontWeight: 'fontWeightBold',
      color: group === 'students' ? 'primary.dark' : 'info.dark',
      bgcolor: 'action.selected',
    },
    children: match.name
      .split(' ')
      .slice(0, 2)
      .map((part) => part[0])
      .join(''),
  };

  if (!match.hasPhoto) return <Avatar {...props} />;
  if (group === 'students') return <StudentPhotoAvatar {...props} studentId={match.id} hasPhoto />;
  return <StaffPhotoAvatar {...props} employeeId={match.id} />;
}

export function PeopleSearchResultGroups({ groups, onSelect }: Props) {
  return (
    <>
      {groups
        .filter(({ items }) => items.length)
        .map(({ key, label, items }) => (
          <Box
            key={key}
            component="section"
            aria-label={label}
            sx={{
              '& + section': { mt: 0.75, pt: 0.75, borderTop: '1px solid', borderColor: 'divider' },
            }}
          >
            <Typography
              component="h3"
              variant="caption"
              color="text.secondary"
              sx={{ fontWeight: 'fontWeightBold', display: 'block', px: 1, pt: 0.75 }}
            >
              {label}
            </Typography>
            {items.map((match) => (
              <ListItemButton
                key={match.id}
                component={RouterLink}
                href={profileHref(match, key)}
                prefetch={false}
                data-people-result
                onClick={onSelect}
                sx={{
                  width: 1,
                  minHeight: 54,
                  borderRadius: 1,
                  gap: 1,
                  textAlign: 'left',
                  '&.Mui-focusVisible': {
                    bgcolor: 'action.selected',
                    outline: '2px solid',
                    outlineColor: 'primary.main',
                    outlineOffset: -2,
                  },
                }}
              >
                <ResultAvatar match={match} group={key} />
                <Box sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                  <Typography component="span" variant="subtitle2" display="block">
                    {match.name}
                  </Typography>
                  <Typography component="span" variant="caption" color="text.secondary">
                    {getDetails(match, key).map((detail, index) => (
                      <span key={`${index}:${detail}`}>
                        {index > 0 && ' · '}
                        <span>{detail}</span>
                      </span>
                    ))}
                  </Typography>
                </Box>
                <Iconify
                  aria-hidden
                  icon="eva:chevron-right-fill"
                  width={16}
                  sx={{ color: 'text.secondary' }}
                />
              </ListItemButton>
            ))}
          </Box>
        ))}
    </>
  );
}
