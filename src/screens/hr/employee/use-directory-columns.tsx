'use client';

import type { LabelColor } from 'src/components/label';
import type { IColumn } from 'src/components/customizabaleTable/types';

import { Label } from 'src/components/label';
import { useMemo, useCallback } from 'react';
import { Iconify } from 'src/components/iconify';
import { hrPaths } from 'src/constants/hr-menus';
import { getRoleColor } from 'src/utils/role-colors';
import CustomTooltip from 'src/components/custom-tooltip';
import { EmployeeGroupType } from 'src/enums/employee-group';
import { convertBase64Format } from 'src/utils/base64Formate';
import UserHoverProfile from 'src/components/student-popover';
import { RouterLink } from 'src/routes/components/router-link';
import ThreeDotsActions from 'src/components/three-dots-actions';
import { Box, Button, Avatar, MenuList, MenuItem } from '@mui/material';
import { RoleColorIndicator } from 'src/components/role-color/RoleColorIndicator';
import { EmployeeStatusType, EmployeeStatusTypeColor } from 'src/enums/employee-status-type';

import { rehireUnavailableReason } from './staff-rehire';
import { isTerminalEmployeeStatus } from './change-status-utils';
import { salaryEditorHref } from '../payroll/structure/salary-editor-navigation';
import { withStaffDirectoryCapabilities } from './staff-directory-column-capabilities';

import type { EmployeeDirectoryRecord } from './types';

type DirectoryOptions = {
  canRehire: boolean;
  canOpenEdit: boolean;
  canOpenSalary: boolean;
  salaryReturnHref: string;
  onView: (id: string) => void;
  onEdit: (row: EmployeeDirectoryRecord) => void;
  onChangeStatus: (row: EmployeeDirectoryRecord) => void;
};
export function useDirectoryColumns({
  canRehire,
  canOpenEdit,
  canOpenSalary,
  salaryReturnHref,
  onView,
  onEdit,
  onChangeStatus,
}: DirectoryOptions) {
  const actions = useCallback(
    ({ popover: pop, row }: { popover: { onClose: () => void }; row: EmployeeDirectoryRecord }) => (
      <MenuList>
        {canOpenSalary && (
          <MenuItem
            component={RouterLink}
            href={salaryEditorHref(row.id, salaryReturnHref)}
            onClick={() => pop.onClose()}
          >
            <Iconify
              icon="material-symbols:payments-outline-sharp"
              sx={{ height: '16px', width: '16px' }}
            />
            Salary Structure
          </MenuItem>
        )}
        {canRehire && isTerminalEmployeeStatus(row.status) && (
          rehireUnavailableReason(row) ? (
            <MenuItem disabled sx={{ maxWidth: 280, whiteSpace: 'normal' }}>
              {rehireUnavailableReason(row)}
            </MenuItem>
          ) : (
            <MenuItem
              component={RouterLink}
              href={`${hrPaths.employee.list}?mode=form&rehire=${encodeURIComponent(row.id)}`}
              onClick={() => pop.onClose()}
            >
              <Iconify icon="mdi:account-plus-outline" width={16} />
              Rehire Staff
            </MenuItem>
          )
        )}
        {canOpenEdit && !isTerminalEmployeeStatus(row.status) && (
          <MenuItem
            onClick={() => {
              pop.onClose();
              onChangeStatus(row);
            }}
          >
            <Iconify icon="mdi:form-dropdown" sx={{ height: '16px', width: '16px' }} />
            Change Status
          </MenuItem>
        )}
      </MenuList>
    ),
    [canOpenEdit, canOpenSalary, canRehire, onChangeStatus, salaryReturnHref]
  );

  const columns: IColumn[] = useMemo(
    () =>
      withStaffDirectoryCapabilities([
        {
          id: 'fullName',
          label: 'Name',
          width: 260,
          minWidth: 240,
          sticky: true,
          stickyOnMobile: false,
          align: 'left',
          render(value, row) {
            return (
              <Box
                display="flex"
                alignItems="center"
                gap={1}
                sx={{
                  cursor: 'pointer',
                  minWidth: 0,
                  maxWidth: '100%',
                  overflow: 'hidden',
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                  '&:hover': { color: 'primary.main', textDecoration: 'underline' },
                }}
              >
                <UserHoverProfile
                  user={{
                    name: value,
                    email: row.email,
                    role: row.roleValue,
                    avatarUrl: convertBase64Format(row.profilePicture),
                    organization: row.organization,
                    mobileNo: row.mobileNo,
                    department: row.department,
                    shift: row.shiftName,
                    joinDate: row.doi,
                    employeeId: row.employeeIdentifier,
                  }}
                  onViewProfile={() => onView(row?.id)}
                  avatarComp={
                    <Avatar
                      alt={value}
                      src={convertBase64Format(row.profilePicture)}
                      sx={{
                        height: 32,
                        width: 32,
                        border: (theme) => `1px solid ${theme.vars.palette.grey[400]}`,
                      }}
                    />
                  }
                />{' '}
                <Button
                  type="button"
                  size="small"
                  aria-label={`View ${value} (${row.employeeIdentifier})`}
                  onClick={() => onView(row?.id)}
                  sx={{
                    minWidth: 0,
                    justifyContent: 'flex-start',
                    textAlign: 'left',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {value} ({row.employeeIdentifier})
                </Button>
              </Box>
            );
          },
        },
        {
          id: 'roleValue',
          label: 'Role',
          align: 'left',
          sticky: false,
          width: 170,
          minWidth: 140,
          maxWidth: 180,
          render(value, row) {
            return (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <RoleColorIndicator color={getRoleColor(value)} />
                <Label variant="soft">{value}</Label>
              </Box>
            );
          },
        },
        {
          id: 'organization',
          label: 'Organization',
          align: 'left',
          width: 180,
          minWidth: 160,
          maxWidth: 240,
          render: (value) => (
            <CustomTooltip title={value || ''}>
              <Box
                component="span"
                tabIndex={value && value !== '-' ? 0 : undefined}
                sx={{
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  maxWidth: 240,
                  overflow: 'hidden',
                  overflowWrap: 'anywhere',
                  whiteSpace: 'normal',
                }}
              >
                {value || '-'}
              </Box>
            </CustomTooltip>
          ),
        },
        {
          id: 'shiftName',
          label: 'Shift',
          align: 'left',
          width: 240,
          minWidth: 200,
          maxWidth: 280,
          cellSx: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
        },
        { id: 'mobileNo', label: 'Mobile', width: 128, minWidth: 120, align: 'left' },
        {
          id: 'email',
          label: 'Email',
          align: 'left',
          width: 220,
          minWidth: 180,
          maxWidth: 260,
          cellSx: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
        },
        {
          id: 'isTeaching',
          filterType: 'enum',
          enumOptions: [
            { label: 'Teaching', value: true },
            { label: 'Non-teaching', value: false },
          ],
          label: 'Group',
          width: 120,
          minWidth: 110,
          align: 'left',
          isFilter: false,
          render(value, row) {
            return EmployeeGroupType[value === true ? 0 : 1];
          },
        },
        {
          id: 'doi',
          label: 'DOJ',
          width: 120,
          minWidth: 110,
          filterType: 'date',
          align: 'left',
        },
        {
          id: 'dob',
          label: 'DOB',
          width: 120,
          minWidth: 110,
          filterType: 'date',
          align: 'left',
        },
        {
          id: 'genderValue',
          label: 'Gender',
          align: 'left',
          width: 96,
          minWidth: 90,
          filterType: 'enum',
          enumOptions: [
            { label: 'Male', value: 'Male' },
            { label: 'Female', value: 'Female' },
          ],
        },
        {
          id: 'statusValue',
          filterType: 'enum',
          enumOptions: ['Active', 'Upcoming', 'Inactive', 'Left', 'Retired'].map((value) => ({
            label: value,
            value,
          })),
          label: 'Status',
          isFilter: false,
          sticky: true,
          stickyPosition: 'right' as const,
          width: 92,
          minWidth: 84,
          align: 'left',
          render(value, row) {
            const color =
              value === 'Upcoming'
                ? 'info'
                : (EmployeeStatusTypeColor[row.status as EmployeeStatusType] as LabelColor);
            return <Label color={color}>{String(value || '-')}</Label>;
          },
        },
        {
          id: 'actions',
          label: 'Actions',
          isSort: false,
          sticky: true,
          stickyPosition: 'right' as const,
          isFilter: false,
          width: 112,
          minWidth: 104,
          headerSx: { px: 1.5 },
          cellSx: { px: 1.5 },
          render(_value, data) {
            // The shared table erases the directory record type at the cell boundary.
            const row = data as EmployeeDirectoryRecord;
            return (
              <ThreeDotsActions
                actions={(props) => actions({ ...props, row })}
                placement="right-top"
                showViewIcon
                showEditIcon={canOpenEdit && !row.hasSubsequentEmployment}
                showThreeDots={canOpenSalary || (isTerminalEmployeeStatus(row.status) ? canRehire : canOpenEdit)}
                handleViewClick={() => {
                  onView(row?.id);
                }}
                handleEditClick={() => {
                  onEdit(row);
                }}
              />
            );
          },
        },
      ]),
    [actions, canOpenEdit, canOpenSalary, canRehire, onEdit, onView]
  );
  return columns;
}
