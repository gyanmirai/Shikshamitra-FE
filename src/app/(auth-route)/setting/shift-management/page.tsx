import { schoolShiftActions } from 'src/constants/institute-setup';
import ExactPermissionGuard from 'src/components/exact-permission-guard';
import ShiftManageMentScreen from 'src/screens/setting/shift-management';

export default function SchoolShiftsPage() {
  return (
    <ExactPermissionGuard permissionKey={schoolShiftActions.view}>
      <ShiftManageMentScreen />
    </ExactPermissionGuard>
  );
}
