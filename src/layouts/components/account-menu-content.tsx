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
  onAuthenticator?: () => void;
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

function renderAccountAction(label: string, icon: string, onClick: () => void) {
  return (
    <MenuItem onClick={onClick}>
      <Iconify icon={icon} width={18} aria-hidden sx={{ color: 'text.secondary', flexShrink: 0 }} />
      <Typography component="span" variant="subtitle2" sx={{ flex: 1, minWidth: 0 }}>
        {label}
      </Typography>
      <Iconify
        icon="mdi:chevron-right"
        width={16}
        aria-hidden
        sx={{ color: 'text.secondary', flexShrink: 0 }}
      />
    </MenuItem>
  );
}

export function AccountMenuContent({
  identity,
  titleId,
  institutionName,
  canUseSelfLeaveCenter,
  canUseLibraryInbox,
  onClose,
  onPassword,
  onAuthenticator,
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
        sx={{ pl: 2.5, pr: 1, pt: 0.5, flexShrink: 0 }}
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
        <MenuList
          aria-label="Account actions"
          sx={{
            px: 1.25,
            py: 0.5,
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
          {onMyLibrary && renderAccountAction('My Library', 'mdi:bookshelf', onMyLibrary)}
          {canUseLibraryInbox &&
            onLibraryInbox &&
            renderAccountAction('Library Inbox', GlobalIcons.bell, onLibraryInbox)}
          {canUseSelfLeaveCenter &&
            renderAccountAction('Leave Center', 'mdi:calendar-account', onLeaveCenter)}
          {canUseSelfLeaveCenter && renderAccountAction('Profile', 'mdi:user-box', onProfile)}
          {checkingStaffAccess && (
            <MenuItem disabled>
              <Typography component="span" role="status" variant="body2">
                Checking staff access...
              </Typography>
            </MenuItem>
          )}
          {onRetryStaffAccess &&
            renderAccountAction('Retry staff access check', 'mdi:refresh', onRetryStaffAccess)}
          {onMyAttendance &&
            renderAccountAction('My attendance', 'mdi:calendar-check-outline', onMyAttendance)}
          {onMyPayslips &&
            renderAccountAction('My payslips', 'mdi:file-document-outline', onMyPayslips)}
          {onMyTraining &&
            renderAccountAction('My training', 'mdi:certificate-outline', onMyTraining)}
          {onAuthenticator && renderAccountAction('Two-step verification', 'mdi:shield-key-outline', onAuthenticator)}
          {renderAccountAction('Change Password', 'solar:key-minimalistic-outline', onPassword)}
        </MenuList>
      </Box>
      <Divider aria-label="Account sign out" sx={{ flexShrink: 0 }} />
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'flex-end',
          flexWrap: 'wrap',
          gap: 1,
          flex: '0 0 auto',
          boxSizing: 'border-box',
          px: 2,
          py: 1,
        }}
      >
        <SignOutButton
          allDevices
          onClose={onClose}
          fullWidth={false}
          variant="text"
          size="small"
          sx={{ minHeight: 44, whiteSpace: 'normal' }}
        />
        <SignOutButton
          onClose={onClose}
          fullWidth={false}
          variant="outlined"
          size="small"
          startIcon={<Iconify icon="solar:logout-2-outline" width={18} aria-hidden />}
          sx={{
            minHeight: 44,
            height: 'auto',
            maxWidth: '100%',
            borderColor: 'divider',
            whiteSpace: 'normal',
            overflowWrap: 'anywhere',
            lineHeight: 1.35,
            color: 'error.dark',
            [stylesMode.dark]: { color: 'error.light' },
          }}
        />
      </Box>
    </>
  );
}
