import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { communicationPaths } from 'src/constants/comminication-menu';

import type { ISchoolWiseAnnouncement } from '../type';

// ----------------------------------------------------------------------

interface Props {
  open: boolean;
  editingAnnouncement: ISchoolWiseAnnouncement | null;
  onBackToDashboard: () => void;
  onCloseDialog: (_e: any, isSubmit?: boolean) => void;
}

export default function AnnouncementBreadcrumbs({
  open,
  editingAnnouncement,
  onBackToDashboard,
  onCloseDialog,
}: Props) {
  if (open) {
    return (
      <CustomBreadcrumbs
        heading={editingAnnouncement ? 'Update Announcement' : 'Add Announcement'}
        description={
          editingAnnouncement
            ? 'Update this school-wide announcement with revised messages, event details, or notifications. Efficiently share updated information with students, teachers, and staff.'
            : 'Create or update school-wide announcements with important messages, event details, or notifications. Share information efficiently with students, teachers, and staff.'
        }
        links={[
          { name: 'Communication', href: communicationPaths.dashboard },
          {
            name: 'Announcements',
            onClick: onBackToDashboard,
          },
          { name: editingAnnouncement ? 'Update Announcement' : 'Add Announcement' },
        ]}
        isBack
        onBack={() => onCloseDialog(null, false)}
      />
    );
  }

  return (
    <CustomBreadcrumbs
      heading="Announcements"
      description="Review school announcements and manage their publication."
      links={[
        { name: 'Communication', href: communicationPaths.dashboard },
        { name: 'Announcements' },
      ]}
      sx={{ px: 1, flexShrink: 0 }}
    />
  );
}
