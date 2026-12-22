import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Divider from '@mui/material/Divider';
import MenuList from '@mui/material/MenuList';
import MenuItem from '@mui/material/MenuItem';
import { stylesMode } from 'src/theme/styles';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';

import { SignOutButton } from './sign-out-button';
import { AccountSummary } from './account-summary';

import type { AccountIdentity } from './account-identity';

type Props = {
  identity: AccountIdentity;
  titleId: string;
  institutionName?: string;
  canUseSelfLeaveCenter: boolean;
  canUseLibraryInbox?: boolean;
  onClose: () => void;
  onPassword: () => void;
  onProfile: () => void;
  onLeaveCenter: () => void;
  checkingStaffAccess?: boolean;
  onRetryStaffAccess?: () => void;
  onMyAttendance?: () => void;
  onMyPayslips?: () => void;
  onMyTraining?: () => void;
  onLibraryInbox?: () => void;
  onMyLibrary?: () => void;
};

export function AccountMenuContent({
  identity,
  titleId,
  institutionName,
  canUseSelfLeaveCenter,
  canUseLibraryInbox,
  onClose,
  onPassword,
  onProfile,
  onLeaveCenter,
  checkingStaffAccess,
  onRetryStaffAccess,
  onMyAttendance,
  onMyPayslips,
  onMyTraining,
  onLibraryInbox,
  onMyLibrary,
}: Props) {
  return (
    <>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ pl: 3, pr: 1, pt: 1, flexShrink: 0 }}
      >
        <Typography id={titleId} component="h2" variant="subtitle1">
          My Account
        </Typography>
        <IconButton
          autoFocus
          aria-label="Close account menu"
          onClick={onClose}
          sx={{ width: 44, height: 44 }}
        >
          <Iconify icon="mingcute:close-line" width={20} />
        </IconButton>
      </Stack>
      <Box
        sx={{
          flex: '1 1 auto',
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'hidden',
          overscrollBehavior: 'contain',
        }}
      >
        <AccountSummary identity={identity} institutionName={institutionName} />
        <Divider />
        <MenuList
          aria-label="Account actions"
          sx={{
            p: 1,
            maxHeight: 'none',
            '& .MuiMenuItem-root': {
              boxSizing: 'border-box',
              height: 'auto',
              minHeight: 48,
              gap: 1.5,
              py: 1,
              borderRadius: 1,
              alignItems: 'center',
              whiteSpace: 'normal',
              overflowWrap: 'anywhere',
              lineHeight: 1.35,
            },
          }}
        >
          {onMyLibrary && (
            <MenuItem onClick={onMyLibrary}>
              <Iconify icon="mdi:bookshelf" width={20} />
              My Library
            </MenuItem>
          )}
          {canUseLibraryInbox && onLibraryInbox && (
            <MenuItem onClick={onLibraryInbox}>
              <Iconify icon={GlobalIcons.bell} width={20} />
              Library Inbox
            </MenuItem>
          )}
          {canUseSelfLeaveCenter &&
            [
              { label: 'Leave Center', icon: 'mdi:calendar-account', onClick: onLeaveCenter },
              { label: 'Profile', icon: 'mdi:user-box', onClick: onProfile },
            ].map((action) => (
              <MenuItem key={action.label} onClick={action.onClick}>
                <Iconify icon={action.icon} width={20} />
                {action.label}
              </MenuItem>
            ))}
          {checkingStaffAccess && (
            <MenuItem disabled>
              <Typography component="span" role="status" variant="body2">
                Checking staff access...
              </Typography>
            </MenuItem>
          )}
          {onRetryStaffAccess && (
            <MenuItem onClick={onRetryStaffAccess}>
              <Iconify icon="mdi:refresh" width={20} />
              Retry staff access check
            </MenuItem>
          )}
          {onMyAttendance && (
            <MenuItem onClick={onMyAttendance}>
              <Iconify icon="mdi:calendar-check-outline" width={20} />
              My attendance
            </MenuItem>
          )}
          {onMyPayslips && (
            <MenuItem onClick={onMyPayslips}>
              <Iconify icon="mdi:file-document-outline" width={20} />
              My payslips
            </MenuItem>
          )}
          {onMyTraining && (
            <MenuItem onClick={onMyTraining}>
              <Iconify icon="mdi:certificate-outline" width={20} />
              My training
            </MenuItem>
          )}
          <MenuItem onClick={onPassword}>
            <Iconify icon="solar:key-minimalistic-outline" width={20} />
            Change Password
          </MenuItem>
        </MenuList>
      </Box>
      <Divider aria-label="Account sign out" sx={{ mx: 2, flexShrink: 0 }} />
      <Box
        sx={{
          display: 'flex',
          width: '100%',
          flex: '0 0 auto',
          boxSizing: 'border-box',
          px: 1,
          pt: 1,
          pb: 1,
        }}
      >
        <SignOutButton
          onClose={onClose}
          variant="text"
          size="medium"
          startIcon={<Iconify icon="solar:logout-2-outline" width={20} />}
          sx={{
            display: 'flex',
            position: 'relative',
            flex: '0 0 auto',
            width: '100%',
            justifyContent: 'flex-start',
            px: 2,
            py: 1,
            boxSizing: 'border-box',
            minHeight: 48,
            height: 'auto',
            whiteSpace: 'normal',
            overflowWrap: 'anywhere',
            lineHeight: 1.35,
            color: 'error.dark',
            [stylesMode.dark]: { color: 'error.light' },
            '& .MuiButton-startIcon': { mr: 1.5 },
          }}
        />
      </Box>
    </>
  );
}
