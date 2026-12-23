import type { LabelColor } from 'src/components/label';

import { motion } from 'framer-motion';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { alpha, useTheme } from '@mui/material/styles';
import { Box, Avatar, Skeleton, Typography } from '@mui/material';
import { EmployeeStatusType, EmployeeStatusTypeColor } from 'src/enums/employee-status-type';

import type { IReportingManager } from '../types';

export const getInitials = (name?: string) => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export const RightEmptyState = () => (
  <motion.div
    key="empty"
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.2 }}
    style={{ height: '100%' }}
  >
    <Box
      sx={{
        height: '100%',
        minHeight: 200,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1,
        px: 3,
        textAlign: 'center',
      }}
    >
      <Box sx={{ mb: 0.5, color: '#00897B' }}>
        <Iconify icon="solar:user-id-bold" width={48} />
      </Box>

      <Typography variant="subtitle2" fontWeight={700} color="text.primary">
        No manager selected yet
      </Typography>

      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 280, lineHeight: 1.6 }}>
        Pick a reporting manager from the dropdown on the left to see their full profile,{' '}
        <Box component="span" sx={{ color: '#1565C0', cursor: 'pointer' }}>
          contact details
        </Box>
        , and{' '}
        <Box component="span" sx={{ color: '#1565C0', cursor: 'pointer' }}>
          team here
        </Box>
        .
      </Typography>
    </Box>
  </motion.div>
);

export const RightLoadingState = () => (
  <motion.div
    key="loading"
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.15 }}
  >
    <Box display="flex" alignItems="center" gap={1} mb={2.5}>
      <Skeleton variant="circular" width={52} height={52} />
      <Box flex={1}>
        <Skeleton width="60%" height={20} sx={{ mb: 0.5 }} />
        <Skeleton width="40%" height={16} />
      </Box>
      <Skeleton width={60} height={24} sx={{ borderRadius: 1 }} />
    </Box>
    {[1, 2, 3, 4].map((i) => (
      <Box key={i} display="flex" alignItems="center" gap={1} mb={1.5}>
        <Skeleton variant="rounded" width={30} height={30} />
        <Box flex={1}>
          <Skeleton width="30%" height={14} sx={{ mb: 0.25 }} />
          <Skeleton width="60%" height={16} />
        </Box>
      </Box>
    ))}
  </motion.div>
);

const getStatusColor = (status?: number): LabelColor => {
  if (status === undefined || status === null) return 'default';
  return (EmployeeStatusTypeColor[status as EmployeeStatusType] ?? 'default') as LabelColor;
};

const getStatusLabel = (status?: number): string => {
  if (status === undefined || status === null) return 'Unknown';
  return EmployeeStatusType[status as EmployeeStatusType] ?? 'Unknown';
};

export const RightManagerProfile = ({
  employee,
}: {
  employee: Partial<Omit<IReportingManager, 'kind' | 'status'>> & {
    status?: number | null;
    mobileNo?: string;
    department?: string;
    roleName?: string;
  };
}) => {
  const theme = useTheme();

  const detailRows = [
    {
      icon: 'solar:letter-bold',
      label: 'Email',
      value: employee?.email,
    },
    {
      icon: 'solar:phone-bold',
      label: 'Contact',
      value: employee?.mobileNo,
    },
    {
      icon: 'solar:buildings-2-bold',
      label: 'Department',
      value: employee?.department,
    },
    {
      icon: 'solar:user-id-bold',
      label: 'Staff ID',
      value: employee?.employeeIdentifier,
    },
  ];

  return (
    <motion.div
      key={employee?.id}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.25 }}
    >
      <Box display="flex" alignItems="center" gap={1} mb={2.5}>
        <Avatar
          sx={{
            width: 52,
            height: 52,
            fontSize: 18,
            fontWeight: 700,
            bgcolor: '#00897B',
            color: '#fff',
          }}
        >
          {getInitials(employee?.fullName)}
        </Avatar>
        <Box flex={1}>
          <Typography variant="subtitle1" fontWeight={700} color="text.primary">
            {employee?.fullName}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {[employee?.roleName, employee?.employeeIdentifier].filter(Boolean).join(' · ')}
          </Typography>
        </Box>
        <Label color={getStatusColor(employee?.status ?? undefined)} variant="soft">
          {getStatusLabel(employee?.status ?? undefined)}
        </Label>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {detailRows.map((row) =>
          row.value ? (
            <Box key={row.label} display="flex" alignItems="center" gap={1}>
              <Box
                sx={{
                  width: 30,
                  height: 30,
                  borderRadius: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  bgcolor: alpha(theme.palette.primary.main, 0.08),
                  flexShrink: 0,
                }}
              >
                <Iconify icon={row.icon} width={15} color="primary.main" />
              </Box>
              <Box>
                <Typography
                  variant="caption"
                  color="text.disabled"
                  fontWeight={600}
                  display="block"
                  lineHeight={1}
                >
                  {row.label}
                </Typography>
                <Typography variant="body2" color="text.primary" fontWeight={500}>
                  {row.value}
                </Typography>
              </Box>
            </Box>
          ) : null
        )}
      </Box>
    </motion.div>
  );
};
