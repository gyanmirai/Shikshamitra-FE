'use client';

import type { TabComponentType } from 'src/screens/hr/leave-request';

import { Iconify } from 'src/components/iconify';
import { fNumber } from 'src/utils/format-number';
import { Box, Card, Link, CardContent } from '@mui/material';
import { Label, type LabelColor } from 'src/components/label';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import DashBoardQuickAction from 'src/components/dashboard-quick-action';

import ActivityDashboardCards from './component/activityDashboardCards';
import ActivityStudentEnrollment from './component/activityStudentEnrollment';

const Dashboard = (props: TabComponentType) => (
  <Box>
    <CustomBreadcrumbs
      sx={{ mb: 1 }}
      heading="Dashboard"
      description="Sample activities and dynamic groups."
      links={[{ name: 'Academics' }, { name: 'Activity' }, { name: 'Dashboard' }]}
      action={
        <DashBoardQuickAction
          actions={[
            {
              icon: 'mdi:plus',
              label: 'Dynamic Group',
              href: '/academic/dynamicGroup',
              color: 'primary',
            },
            {
              icon: 'mdi:plus',
              label: 'Activity',
              href: '/academic/activityManagement',
              color: 'warning',
            },
          ]}
        />
      }
    />
    <ActivityDashboardCards />
    <ActivityStudentEnrollment />
  </Box>
);

export default Dashboard;

interface DashboardCardProps {
  title: string;
  icon: string;
  value?: number | string;
  labels?: { name: string; color: LabelColor }[];
  color: string;
  href?: string;
}

export const ActivityDashboardCard = ({
  title,
  icon,
  value,
  labels = [],
  href = '',
  color,
}: DashboardCardProps) => (
    <Box
      component={Link}
      href={href}
      sx={{
        textDecoration: 'none',
        height: '100%',
        display: 'block',
      }}
    >
      <Card
        sx={{
          height: '100%',
          transition: 'all 0.3s ease',
          '&:hover': {
            boxShadow: 'var(--shadows-8)',
            scale: 1.03,
          },
        }}
      >
        <CardContent
          sx={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            position: 'relative',
            pt: 3, // Consistent top padding for all cards
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'flex-start', // Changed from center to flex-start
              width: '100%',
              mb: 2,
              minHeight: 40,
            }}
          >
            <Box
              sx={{
                typography: 'subtitle1',
                flex: 1,
                mr: 2,
                mt: 0,
              }}
            >
              {title}
            </Box>
          </Box>

          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <Box
              sx={{
                typography: 'h3',
                mb: 2,
                mt: 1,
              }}
            >
              {typeof value === 'number' ? fNumber(value) : value}
            </Box>

            <Box
              sx={{
                typography: 'subtitle2',
                display: 'flex',
                gap: 1,
                flexWrap: 'wrap',
                mb: 2,
              }}
            >
              {labels.map((label, index) => (
                <Label key={index} color={label.color || 'success'}>
                  {label.name}
                </Label>
              ))}
            </Box>
          </Box>

          <Box sx={{ position: 'absolute', right: 24, bottom: 24 }}>
            <Iconify icon={icon} sx={{ width: 50, height: 50, color }} />
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
