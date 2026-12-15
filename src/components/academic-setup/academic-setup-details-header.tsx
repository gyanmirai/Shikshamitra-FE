import type { RootState } from 'src/redux/store';
import type { Division, Standards } from 'src/types/school';

import { useSelector } from 'react-redux';
import { Iconify } from 'src/components/iconify';
import { Box, Link, Breadcrumbs } from '@mui/material';
import { FormSectionHeader } from 'src/components/form-section-card';
import { instituteSetupPermissions } from 'src/constants/institute-setup';
import { useGetRoomByIdQuery } from 'src/redux/InstituteSetup/RoomApi/RoomApi';

import { AcademicNodeActions } from './node-actions';
import { NODE_TYPE_META } from './academic-setup-model';
import { ACADEMIC_LEVEL_HELP } from './academic-setup-guidance';
import { createRoomOption } from '../room-selection/roomOptions';
import { useAcademicSetupContext } from './academic-setup-context';
import { getDivisionRoomReference } from './division-room-reference';
import { getAcademicSetupBreadcrumbs } from './academic-setup-breadcrumbs';

import type {
  AcademicSetupNode,
  AcademicYearRecord,
  AcademicSetupNodeType,
} from './academic-setup-model';

type AcademicSetupDetailsHeaderProps = {
  node: AcademicSetupNode;
  currentYear: AcademicYearRecord;
  onSelectCrumb: (id: string, type: AcademicSetupNodeType, name: string) => void;
};

export const AcademicSetupDetailsHeader = ({
  node,
  currentYear,
  onSelectCrumb,
}: AcademicSetupDetailsHeaderProps) => {
  const meta = NODE_TYPE_META[node.type];
  const crumbs = getAcademicSetupBreadcrumbs(node, currentYear).slice(0, -1);
  const { isOnboarding } = useAcademicSetupContext();
  const division = node.type === 'Division' ? (node.data as Division) : undefined;
  const standard = node.type === 'Standard' ? (node.data as Standards) : undefined;
  const canViewRoom = useSelector((state: RootState) =>
    state.auth.permissions.some(
      (permission: { name: string; isGranted: boolean }) =>
        permission.name === `${instituteSetupPermissions.roomsManagement.room}.View` &&
        permission.isGranted
    )
  );
  const roomReference = getDivisionRoomReference(division?.roomId, division?.roomNumber);
  const room = useGetRoomByIdQuery(roomReference.id, {
    skip: isOnboarding || !canViewRoom || !roomReference.id,
  });
  const roomLabel =
    (room.currentData && createRoomOption(room.currentData).label) ||
    roomReference.label ||
    (room.isFetching
      ? 'Loading room details…'
      : roomReference.id
        ? 'Details unavailable'
        : 'Unassigned');
  const shiftLabel =
    standard?.shift?.shiftName?.trim() ||
    (standard?.shiftId ? 'Details unavailable' : 'Unassigned');
  const details = [
    division && `${division.strength ?? '—'} student capacity`,
    !isOnboarding && standard && `Shift: ${shiftLabel}`,
    !isOnboarding && division && `Room: ${roomLabel}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Box sx={{ p: 1, borderBottom: '1px solid', borderColor: 'divider', flexShrink: 0 }}>
      {crumbs.length > 0 && (
        <Breadcrumbs
          aria-label="Selected hierarchy path"
          separator={<Iconify icon="eva:arrow-ios-forward-fill" width={16} aria-hidden />}
          sx={{ mb: 1 }}
        >
          {crumbs.map((crumb) => {
            const crumbLabel = NODE_TYPE_META[crumb.type].label;

            return (
              <Link
                key={`${crumb.type}-${crumb.id}`}
                component="button"
                type="button"
                variant="caption"
                aria-label={`Open ${crumbLabel} ${crumb.name}`}
                onClick={() => onSelectCrumb(crumb.id, crumb.type, crumb.name)}
                sx={{
                  color: 'text.secondary',
                  textDecoration: 'none',
                  '&:hover': { textDecoration: 'underline' },
                }}
              >
                {crumb.name}
              </Link>
            );
          })}
        </Breadcrumbs>
      )}

      <FormSectionHeader
        icon={node.type === 'Academic Year' ? NODE_TYPE_META['Education Board'].icon : meta.icon}
        iconSize={16}
        title={node.type === 'Academic Year' ? meta.childLabel : node.name}
        titleTypographyProps={{
          variant: 'subtitle1',
          fontWeight: 700,
          sx: { overflowWrap: 'anywhere' },
        }}
        description={details || undefined}
        descriptionTooltip={ACADEMIC_LEVEL_HELP[node.type]}
        action={<AcademicNodeActions node={node} />}
        actionFullWidthOnMobile={node.type !== 'Academic Year'}
      />
    </Box>
  );
};
