import { settingPath } from 'src/routes/paths';

import menuIconView from './icon-view';
import { defaultModulePermissionName } from './student-menu';

const defaultInstituteSetupPermissionName = 'InstituteSetup.';
const roomPermissionName = `${defaultModulePermissionName}${defaultInstituteSetupPermissionName}RoomManagement.Room`;

export const schoolShiftActions = {
  view: 'InstituteSetup.ShiftManagement.View',
  add: 'InstituteSetup.ShiftManagement.Add',
  edit: 'InstituteSetup.ShiftManagement.Edit',
  delete: 'InstituteSetup.ShiftManagement.Delete',
};

export const roomManagementActions = {
  view: `${roomPermissionName}.View`,
  add: `${roomPermissionName}.Add`,
  delete: `${roomPermissionName}.Delete`,
};

export const instituteSetupPaths = {
  academicSetup: '/setting/academic-setup',
  schoolIdentity: '/setting/school-identity',
  schoolDocuments: '/setting/school-documents',
  reports: '/setting/reports',
  shiftManagement: '/setting/shift-management',
  roomsManagement: {
    root: '/setting/room-management',
    building: '/setting/building-management',
    roomType: '/setting/room-type',
    room: '/setting/room',
  },
};

export const instituteSetupPermissions = {
  root: `${defaultModulePermissionName}InstituteSetup`,
  academicSetup: `${defaultModulePermissionName}${defaultInstituteSetupPermissionName}AcademicSetup`,
  academicSetupView: 'InstituteSetup.AcademicSetup.View',
  academicSetupAdd: 'InstituteSetup.AcademicSetup.Add',
  academicSetupEdit: 'InstituteSetup.AcademicSetup.Edit',
  schoolIdentity: 'InstituteSetup.SchoolIdentity.View',
  schoolDocuments: 'InstituteSetup.SchoolDocuments.View',
  reports: 'InstituteSetup.Reports.View',
  shiftManagement: `${defaultModulePermissionName}${defaultInstituteSetupPermissionName}ShiftManagement`,
  roomsManagement: {
    root: `${defaultModulePermissionName}${defaultInstituteSetupPermissionName}RoomManagement`,
    building: `${defaultModulePermissionName}${defaultInstituteSetupPermissionName}BuildingManagement`,
    roomType: `${defaultModulePermissionName}${defaultInstituteSetupPermissionName}RoomTypeManagement`,
    room: roomPermissionName,
  },
};

const instituteSetupModule = {
  [settingPath]: [
    {
      subheader: '',
      items: [
        // {
        //   title: 'Basic Information',
        //   path: '/setting/basic-information',
        //   _action: 'basic-information',
        //   shortcutKey: 'Ctrl+B',
        //   shortcutKeyName: 'Ctrl+B',
        // },
        {
          title: 'Rooms & Buildings',
          path: instituteSetupPaths.roomsManagement.root,
          _action: 'building-management',
          shortcutKey: 'Ctrl+B',
          shortcutKeyName: 'Ctrl+B',
          permissionName: instituteSetupPermissions.roomsManagement.root,
          icon: menuIconView('mdi:door-closed'),
          children: [
            {
              title: 'Buildings',
              path: instituteSetupPaths.roomsManagement.building,
              _action: 'building-list',
              shortcutKey: 'Ctrl+B+L',
              shortcutKeyName: 'Ctrl+B+L',
              permissionName: instituteSetupPermissions.roomsManagement.building,
              icon: menuIconView('mdi:office-building'),
            },
            {
              title: 'Room Types',
              path: instituteSetupPaths.roomsManagement.roomType,
              _action: 'room-type-management',
              shortcutKey: 'Ctrl+B+T',
              shortcutKeyName: 'Ctrl+B+T',
              permissionName: instituteSetupPermissions.roomsManagement.roomType,
              icon: menuIconView('mdi:door-sliding'),
            },
            {
              title: 'Rooms',
              path: instituteSetupPaths.roomsManagement.room,
              _action: 'room-management',
              shortcutKey: 'Ctrl+B+R',
              shortcutKeyName: 'Ctrl+B+R',
              permissionName: instituteSetupPermissions.roomsManagement.room,
              icon: menuIconView('mdi:door-closed'),
            },
          ],
        },
        {
          title: 'School Shifts',
          path: instituteSetupPaths.shiftManagement,
          _action: 'shift-management',
          shortcutKey: 'Ctrl+S',
          shortcutKeyName: 'Ctrl+S',
          permissionName: instituteSetupPermissions.shiftManagement,
          permissionChildren: [
            { title: 'School Shifts', permissionName: schoolShiftActions.view },
          ],
          icon: menuIconView('mdi:clock-time-three-outline'),
        },
        {
          title: 'Academic Setup',
          path: instituteSetupPaths.academicSetup,
          _action: 'academic-year-setup',
          shortcutKey: 'Ctrl+A',
          shortcutKeyName: 'Ctrl+A',
          permissionName: instituteSetupPermissions.academicSetup,
          permissionChildren: [
            { title: 'Academic Setup', permissionName: instituteSetupPermissions.academicSetupView },
          ],
          icon: menuIconView('mdi:school-outline'),
        },
        {
          title: 'School Identity',
          path: instituteSetupPaths.schoolIdentity,
          _action: 'school-identity',
          permissionName: instituteSetupPermissions.schoolIdentity,
          visibilityPermissionName: 'ShikshaMitra.Module.InstituteSetup.SchoolIdentity',
          icon: menuIconView('mdi:badge-account-horizontal-outline'),
        },
        {
          title: 'School Documents',
          path: instituteSetupPaths.schoolDocuments,
          _action: 'school-documents',
          permissionName: instituteSetupPermissions.schoolDocuments,
          visibilityPermissionName: 'ShikshaMitra.Module.InstituteSetup.SchoolDocuments',
          icon: menuIconView('mdi:file-document-multiple-outline'),
        },
        {
          title: 'Reports',
          path: instituteSetupPaths.reports,
          _action: 'institute-setup-reports',
          permissionName: instituteSetupPermissions.reports,
          visibilityPermissionName: 'ShikshaMitra.Module.InstituteSetup.Reports',
          icon: menuIconView('mdi:chart-box-outline'),
        },
      ],
    },
  ],
};

export default instituteSetupModule;
