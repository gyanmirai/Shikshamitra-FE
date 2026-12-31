'use client';

import { useEffect } from 'react';
import { varAlpha } from 'src/theme/styles';
import { Iconify } from 'src/components/iconify';
import CustomizableTable from 'src/components/customizabaleTable';
import {
  Box,
  Card,
  Stack,
  Skeleton,
  Typography,
} from '@mui/material';

import { useRoomUsageReport } from '../roomAvailability.hooks';

import type { UsageReportData } from '../types';

type KpiColor = 'primary' | 'success' | 'warning' | 'error' | 'info';

const KPI_CARDS = (data: UsageReportData[]) => {
  const total = data.length;
  const totalReservations = data.reduce((s, r) => s + r.reservationCount, 0);
  const totalCancellations = data.reduce((s, r) => s + r.cancellationCount, 0);
  const totalMaintenance = data.reduce((s, r) => s + r.maintenanceCount, 0);

  return [
    {
      label: 'Total Rooms',
      value: total,
      icon: 'mdi:door',
      color: 'primary' as KpiColor,
    },
    {
      label: 'Reservations',
      value: totalReservations,
      icon: 'mdi:calendar-check',
      color: 'info' as KpiColor,
    },
    {
      label: 'Cancellations',
      value: totalCancellations,
      icon: 'mdi:calendar-remove',
      color: 'error' as KpiColor,
    },
    {
      label: 'Maintenance Events',
      value: totalMaintenance,
      icon: 'mdi:wrench',
      color: 'warning' as KpiColor,
    },
  ];
};

export const RoomUsageReport = () => {
  const { data, isLoading, fetch } = useRoomUsageReport();

  useEffect(() => {
    fetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (isLoading) {
    return (
      <Stack spacing={1}>
        <Box
          sx={{
            display: 'grid',
            gap: 1,
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, minmax(0, 1fr))',
              md: 'repeat(4, 1fr)',
            },
          }}
        >
          {[1, 2, 3, 4].map((i) => (
            <Box key={i}>
              <Skeleton variant="rectangular" height={66} sx={{ borderRadius: 1.5 }} />
            </Box>
          ))}
        </Box>
        <Skeleton variant="rectangular" height={350} sx={{ borderRadius: 2 }} />
      </Stack>
    );
  }

  const kpis = KPI_CARDS(data);

  return (
    <Stack spacing={1}>
      {/* KPI Cards */}
      <Box>
        <Typography variant="h6" sx={{ mb: 1.5 }}>
          Usage Overview
        </Typography>
        <Box
          sx={{
            display: 'grid',
            gap: 1,
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, minmax(0, 1fr))',
              md: 'repeat(3, minmax(0, 1fr))',
              lg: 'repeat(4, minmax(0, 1fr))',
            },
          }}
        >
          {kpis.map((kpi) => (
            <Box key={kpi.label}>
              <Card
                sx={{
                  minHeight: 66,
                  p: 1.5,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1.5,
                  boxShadow: 'none',
                }}
              >
                <Stack direction="row" alignItems="center" spacing={1}>
                  <Box
                    sx={{
                      width: 36,
                      height: 36,
                      borderRadius: 1.25,
                      display: 'grid',
                      placeItems: 'center',
                      bgcolor: (theme) => varAlpha(theme.vars.palette[kpi.color].mainChannel, 0.12),
                      color: `${kpi.color}.main`,
                      flexShrink: 0,
                    }}
                  >
                    <Iconify icon={kpi.icon} width={20} />
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="h5" fontWeight={700} sx={{ lineHeight: 1 }} noWrap>
                      {kpi.value}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap display="block" mt={0.5}>
                      {kpi.label}
                    </Typography>
                  </Box>
                </Stack>
              </Card>
            </Box>
          ))}
        </Box>
      </Box>

      {/* Detailed Table */}
      <Box>
        <Typography variant="h6" sx={{ mb: 1.5 }}>
          Room-wise Report
        </Typography>
        <CustomizableTable
          tableId="room-usage-report-enhanced"
          tableTitle="Room Usage Report"
          data={data}
          columns={[
            { id: 'roomName', label: 'Room', minWidth: 140, sticky: true },
            { id: 'buildingName', label: 'Building', minWidth: 120 },
            { id: 'type', label: 'Type', minWidth: 130 },
            { id: 'capacity', label: 'Capacity', filterType: 'number', minWidth: 100 },
            {
              id: 'reservationCount',
              label: 'Reservations',
              filterType: 'number',
              minWidth: 120,
            },
            { id: 'maintenanceCount', label: 'Maintenance events', filterType: 'number', minWidth: 130 },
            {
              id: 'cancellationCount',
              label: 'Cancellations',
              filterType: 'number',
              minWidth: 120,
            },
          ]}
        />
      </Box>
    </Stack>
  );
};
