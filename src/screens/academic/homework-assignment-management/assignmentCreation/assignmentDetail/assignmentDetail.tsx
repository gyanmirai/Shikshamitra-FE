import type { SxProps } from '@mui/material';

import React from 'react';
import { varAlpha } from 'src/theme/styles';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { Box, Card, Divider, Typography } from '@mui/material';
import { ASSIGNMENT_SUBMISSION_TYPE_LABELS } from 'src/enums/assignment';

import AssignmentOverview from './assignmentOverview';
import { LearningTaskDetailsSkeleton } from '../../components/LearningTaskDetailsSkeleton';

import type { IAssignment } from '../type';

// Reusable Info Item Component matching BasicChargeAccordianCard pattern
interface InfoItemProps {
  icon: React.ReactNode;
  label: string;
  value: string | number | undefined;
}

export const InfoItem = ({ icon, label, value }: InfoItemProps) => (
  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
    <Box
      sx={{
        width: 40,
        height: 40,
        borderRadius: 1.5,
        bgcolor: (theme) => varAlpha(theme.palette.primary.mainChannel, 0.08),
        color: 'primary.main',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {React.cloneElement(icon as React.ReactElement<{ sx?: SxProps }>, { sx: { fontSize: 20 } })}
    </Box>
    <Box sx={{ minWidth: 0 }}>
      <Typography
        variant="subtitle2"
        sx={{ color: 'text.secondary', display: 'block', fontWeight: 500 }}
      >
        {label}
      </Typography>
      <Typography
        variant="subtitle2"
        sx={{ fontWeight: 600, color: 'text.primary', wordBreak: 'break-word' }}
      >
        {value || 'N/A'}
      </Typography>
    </Box>
  </Box>
);

const ViewAssignmentDetails = ({
  assignment,
  isLoading,
}: {
  assignment: IAssignment | null;
  isLoading?: boolean;
}) => {
  if (isLoading) return <LearningTaskDetailsSkeleton />;
  if (!assignment) {
    return (
      <Box
        sx={{
          p: 2,
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Box
          sx={{
            p: 2,
            borderRadius: 2,
            bgcolor: 'background.neutral',
            border: (theme) => `1px dashed ${theme.palette.divider}`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 1,
            textAlign: 'center',
          }}
        >
          <Iconify
            icon="solar:clipboard-list-bold-duotone"
            sx={{ width: 64, height: 64, color: 'text.disabled' }}
          />
          <Typography variant="h6" sx={{ color: 'text.secondary' }}>
            No Assignment details available
          </Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 1, height: '100%' }}>
      <Scrollbar sx={{ height: '100%' }}>
        <Card
          sx={{
            mx: 1,
            mb: 2,
            mt: 0.5,
            boxShadow: 'var(--shadows-10)',
            borderRadius: 2,
            overflow: 'hidden',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'stretch' }}>
            {[
              {
                label: 'Subject',
                value: assignment.subjectName || assignment.subjectName || 'N/A',
              },
              {
                label: 'Class',
                value:
                  [
                    assignment.standardName || assignment.className,
                    assignment.divisionMeta?.divisionName ||
                      assignment.divisionSchedules?.[0]?.divisionName ||
                      assignment.divisionMeta?.divisionId,
                  ]
                    .filter(Boolean)
                    .join(' - ') || 'N/A',
              },
              {
                label: 'Type',
                value: assignment.assignmentTypeName || assignment.assignmentsType || 'N/A',
              },
              {
                label: 'Submit Via',
                value: ASSIGNMENT_SUBMISSION_TYPE_LABELS[assignment.submissionType] || 'N/A',
              },
            ].map((item, idx, arr) => (
              <React.Fragment key={item.label}>
                <Box sx={{ flex: 1, px: 3, py: 2 }}>
                  <Typography
                    variant="overline"
                    sx={{
                      color: 'text.secondary',
                      display: 'block',
                      letterSpacing: 1.5,
                      fontSize: '0.65rem',
                      lineHeight: 1.4,
                    }}
                  >
                    {item.label}
                  </Typography>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mt: 0.5 }}>
                    {item.value}
                  </Typography>
                </Box>
                {idx < arr.length - 1 && <Divider orientation="vertical" flexItem />}
              </React.Fragment>
            ))}
          </Box>
        </Card>

        {/* Detailed Overview */}
        <Box sx={{ borderColor: 'divider', mb: 2 }}>
          <AssignmentOverview assignment={assignment} />
        </Box>
      </Scrollbar>
    </Box>
  );
};

export default ViewAssignmentDetails;
