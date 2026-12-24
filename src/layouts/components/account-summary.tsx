import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Avatar from '@mui/material/Avatar';
import Divider from '@mui/material/Divider';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import Typography from '@mui/material/Typography';

import type { AccountIdentity } from './account-identity';

export function AccountSummary({
  identity,
  institutionName,
}: {
  identity: AccountIdentity;
  institutionName?: string;
}) {
  return (
    <Box
      component="section"
      aria-label="Profile summary"
      sx={{
        mx: 2,
        mt: 0.5,
        mb: 0.5,
        border: 1,
        borderColor: 'divider',
        borderRadius: 1.25,
        bgcolor: 'background.neutral',
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ p: 1.5 }}>
        <Avatar
          src={identity.photoURL}
          alt={identity.displayName}
          sx={{
            width: 48,
            height: 48,
            flexShrink: 0,
            bgcolor: 'primary.lighter',
            color: 'primary.darker',
            typography: 'h6',
          }}
        >
          {identity.initials}
        </Avatar>
        <Stack spacing={0.25} sx={{ minWidth: 0, flex: 1 }}>
          <Stack direction="row" alignItems="center" spacing={0.75} useFlexGap flexWrap="wrap">
            <Typography
              variant="subtitle1"
              sx={{ minWidth: 0, overflowWrap: 'anywhere', lineHeight: 1.3 }}
            >
              {identity.displayName}
            </Typography>
            <Label
              color="primary"
              data-slot="account-role"
              sx={{
                height: 'auto',
                minHeight: 20,
                lineHeight: 1.4,
                whiteSpace: 'normal',
                overflowWrap: 'anywhere',
                maxWidth: '100%',
                py: 0.125,
              }}
            >
              {identity.roleLabel || 'Role unavailable'}
            </Label>
          </Stack>
          <Typography variant="body2" sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>
            {identity.email || 'Email unavailable'}
          </Typography>
        </Stack>
      </Stack>
      {institutionName && (
        <>
          <Divider />
          <Stack direction="row" alignItems="flex-start" spacing={1.25} sx={{ p: 1.5 }}>
            <Iconify
              icon="solar:buildings-2-outline"
              width={18}
              aria-hidden
              sx={{ color: 'text.secondary', flexShrink: 0, mt: 0.25 }}
            />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="caption" color="text.secondary">
                Institution
              </Typography>
              <Typography
                variant="subtitle2"
                sx={{ overflowWrap: 'anywhere', textWrap: 'balance' }}
              >
                {institutionName}
              </Typography>
            </Box>
          </Stack>
        </>
      )}
    </Box>
  );
}
