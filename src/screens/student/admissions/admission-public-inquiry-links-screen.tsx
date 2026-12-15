'use client';

import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Box, Button } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { studentPaths } from 'src/constants/student-menu';
import { StudentSetupManagerHeader as CustomBreadcrumbs } from 'src/screens/student/setup/embedding';

import { AdmissionPublicInquiryLinks } from './admission-public-inquiry-links';
import { getAdmissionOfferingPermissions } from './admission-offering-permissions';

export default function AdmissionPublicInquiryLinksScreen() {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const { edit: canEdit, delete: canDelete } = getAdmissionOfferingPermissions(permissions);
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: 1,
        minHeight: 0,
        minWidth: 0,
        gap: 1,
      }}
    >
      <CustomBreadcrumbs
        editorOpen={createOpen}
        heading="Public Inquiry Links"
        description="Create and Manage Public Admission Inquiry Forms and Links."
        links={[
          { name: 'Student', href: studentPaths.dashboard },
          { name: 'Admissions', href: studentPaths.enrollment.root },
          { name: 'Settings', href: studentPaths.enrollment.settings.root },
          { name: 'Public Inquiry Links' },
        ]}
        slotProps={{
          action: { alignSelf: { xs: 'flex-end', md: 'center' }, maxWidth: '100%' },
          heading: {},
          moreLink: {},
          breadcrumbs: {},
        }}
        action={
          canEdit ? (
            <Button
              size="small"
              variant="contained"
              startIcon={<Iconify icon="mdi:link-variant" />}
              onClick={() => setCreateOpen(true)}
            >
              Create Inquiry Link
            </Button>
          ) : undefined
        }
      />
      <AdmissionPublicInquiryLinks
        canEdit={canEdit}
        canDelete={canDelete}
        createOpen={createOpen}
        onCreateClose={() => setCreateOpen(false)}
      />
    </Box>
  );
}
