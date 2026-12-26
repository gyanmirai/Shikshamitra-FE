'use client';

import type { ReactNode } from 'react';

import { useId } from 'react';
import { Label } from 'src/components/label';
import { alpha } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Paper, Drawer, Skeleton, Typography, IconButton } from '@mui/material';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import FinanceFormSkeleton from 'src/screens/finance/components/FinanceFormSkeleton';

import type { IBankAccount } from './type';

type BankActivityDrawerShellProps = {
  open: boolean;
  bank?: IBankAccount | null;
  academicYearName?: string;
  onClose: () => void;
  children: ReactNode;
};

export function BankActivityDrawerShell({
  open,
  bank,
  academicYearName,
  onClose,
  children,
}: BankActivityDrawerShellProps) {
  const titleId = useId();
  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        backdrop: { sx: { bgcolor: (theme) => alpha(theme.palette.common.black, 0.32) } },
        paper: {
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': titleId,
          sx: {
            width: { xs: '100%', md: 'min(1200px, 96vw)' },
            maxWidth: '100%',
            height: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          },
        },
      }}
    >
      <Stack
        component="header"
        direction="row"
        alignItems="center"
        spacing={1.5}
        sx={{
          px: 2,
          py: { xs: 1, sm: 1.5 },
          bgcolor: 'background.paper',
          borderBottom: 1,
          borderColor: 'divider',
          flexShrink: 0,
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          flexWrap="wrap"
          sx={{ flex: 1, minWidth: 0, columnGap: 0.5 }}
        >
          <Typography id={titleId} variant="h6" component="h2" sx={{ overflowWrap: 'anywhere' }}>
            {bank?.bankName || 'Bank Activity'}
          </Typography>
          {bank && (
            <>
              <Typography variant="body2" color="text.secondary">
                {bank.maskedAccountNumber}
              </Typography>
              <Label color={bank.isActive ? 'success' : 'default'}>
                {bank.isActive ? 'Active' : 'Archived'}
              </Label>
            </>
          )}
          <InfoTooltipIcon
            compact
            label={bank ? `${bank.bankName} information` : 'Bank activity information'}
            title="Review credit and debit activity for this bank account. The available balance uses the configured opening balance and confirmed recorded movements."
          />
          <Typography variant="body2" color="text.secondary">
            Academic year: {academicYearName || 'Selected academic year'}
          </Typography>
        </Stack>
        <IconButton
          type="button"
          size="small"
          aria-label={bank ? `Close ${bank.bankName}` : 'Close bank activity'}
          onClick={onClose}
          sx={{ width: 44, height: 44, flexShrink: 0, alignSelf: 'flex-start' }}
        >
          <Iconify icon="mdi:close" width={20} aria-hidden />
        </IconButton>
      </Stack>
      {children}
    </Drawer>
  );
}

export function BankActivityTabRow({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ px: { xs: 1, sm: 2 }, pt: 1, flexShrink: 0 }}>
      <Stack
        direction="row"
        alignItems="center"
        useFlexGap
        flexWrap="wrap"
        sx={{
          bgcolor: 'background.paper',
          border: 1,
          borderColor: 'divider',
          borderRadius: 1,
        }}
      >
        {children}
      </Stack>
    </Box>
  );
}

export function BankActivityDrawerLoading() {
  return (
    <Box sx={{ display: 'grid', flex: 1, minHeight: 0, gridTemplateRows: 'minmax(0, 1fr)' }}>
      <FinanceFormSkeleton label="Loading bank activity">
        <BankActivityTabRow>
          <Stack
            aria-hidden="true"
            direction="row"
            alignItems="center"
            spacing={1}
            sx={{ p: 1, minHeight: 60 }}
          >
            <Skeleton variant="rounded" width={88} height={32} />
            <Skeleton variant="rounded" width={88} height={32} />
          </Stack>
        </BankActivityTabRow>
        <Stack
          aria-hidden="true"
          spacing={2}
          sx={{ flex: 1, minHeight: 0, px: { xs: 2, sm: 3 }, pb: { xs: 2, sm: 3 } }}
        >
          <Skeleton width={144} height={36} />
          <Stack direction="row" spacing={1} alignItems="center">
            <Skeleton variant="rounded" height={40} sx={{ flex: 1 }} />
            <Skeleton variant="circular" width={44} height={44} />
          </Stack>
          <Paper
            variant="outlined"
            sx={{
              flex: 1,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              borderRadius: 2,
              overflow: 'hidden',
            }}
          >
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ sm: 'center' }}
              justifyContent="space-between"
              spacing={1}
              sx={{ p: 2 }}
            >
              <Skeleton variant="rounded" width="min(100%, 300px)" height={36} />
              <Skeleton variant="rounded" width={200} height={30} sx={{ alignSelf: 'flex-end' }} />
            </Stack>
            <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
              {[0, 1, 2, 3, 4, 5].map((row) => (
                <Stack
                  key={row}
                  direction="row"
                  spacing={2}
                  sx={{ px: 2, py: 1.5, borderTop: 1, borderColor: 'divider' }}
                >
                  <Skeleton width="25%" />
                  <Skeleton width="20%" />
                  <Skeleton width="30%" />
                </Stack>
              ))}
            </Box>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ sm: 'center' }}
              justifyContent="space-between"
              spacing={1}
              sx={{ px: 3, py: 2, borderTop: 1, borderColor: 'divider' }}
            >
              <Skeleton width={68} height={22} />
              <Skeleton width={210} height={30} sx={{ maxWidth: '100%', alignSelf: 'flex-end' }} />
            </Stack>
          </Paper>
        </Stack>
      </FinanceFormSkeleton>
    </Box>
  );
}
