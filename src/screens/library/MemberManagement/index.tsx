'use client';

import { useState } from 'react';
import { Box } from '@mui/material';
import CustomDialog from 'src/components/customDialog';
import { libraryPaths } from 'src/constants/library-menus';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import MemberManagementTable from './Components/MemberManagementTable';
import MemberDetailedViewComponent from './Components/MemberDetailedViewComponent';

import type { IMember } from './Components/type';

export default function MemberManagement({ showBreadCumb = true }: { showBreadCumb?: boolean }) {
  const [member, setMember] = useState<IMember | null>(null);
  const close = () => setMember(null);

  return (
    <Box
      data-testid="library-members-page"
      sx={{ height: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}
    >
      {showBreadCumb && (
        <CustomBreadcrumbs
          heading="Library Members"
          description="Find a student or staff member to review loans, reservations, charges and borrowing history."
          links={[{ name: 'Library', href: libraryPaths.dashboard }, { name: 'Library Members' }]}
          sx={{ px: 1 }}
        />
      )}
      <MemberManagementTable onView={setMember} />
      {member && (
        <CustomDialog handleClose={close} open maxWidth="lg" title="Member Details">
          <MemberDetailedViewComponent member={member} onClose={close} />
        </CustomDialog>
      )}
    </Box>
  );
}
