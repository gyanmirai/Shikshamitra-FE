import type { RootState } from 'src/redux/store';

import Link from 'next/link';
import { Button } from '@mui/material';
import { useSelector } from 'react-redux';
import { Iconify } from 'src/components/iconify';
import { EmptyContent } from 'src/components/empty-content';
import { hasGrantedPermission } from 'src/utils/permissions';
import { academicPaths, academicPermissions } from 'src/constants/academic-menu';

const Setting = () => {
  const { permissions } = useSelector((state: RootState) => state.auth);
  const canViewGradeScales = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.settings.gradeScaling}.View`
  );

  return (
    <EmptyContent
      filled
      title="Assessment settings are unavailable in this workspace"
      action={
        canViewGradeScales ? (
          <Button
            component={Link}
            href={academicPaths.examination.settings.gradeScaling}
            size="small"
            variant="contained"
            startIcon={<Iconify icon="mdi:cog-outline" />}
          >
            Open grade scaling
          </Button>
        ) : undefined
      }
    />
  );
};

export default Setting;
