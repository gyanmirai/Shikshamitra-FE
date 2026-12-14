import { roomManagementActions } from 'src/constants/institute-setup';
import ExactPermissionGuard from 'src/components/exact-permission-guard';
import RoomCreateManagement from 'src/screens/setting/RoomManagement/RoomCreateManagement';

export default function RoomsPage() {
  return (
    <ExactPermissionGuard permissionKey={roomManagementActions.view}>
      <RoomCreateManagement />
    </ExactPermissionGuard>
  );
}
