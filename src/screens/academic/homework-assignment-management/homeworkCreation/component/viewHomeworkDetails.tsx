import type { SxProps } from '@mui/material';
import type { Theme } from '@mui/material/styles';

import React from 'react';
import { varAlpha } from 'src/theme/styles';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { SubmissionType } from 'src/enums/submission_type';
import { Box, Card, Divider, Typography } from '@mui/material';

import HomeworkOverview from './viewHomeworkDetails/homeworkOverview';
import { LearningTaskDetailsSkeleton } from '../../components/LearningTaskDetailsSkeleton';

import type { IHomework } from '../type';

// Reusable Info Item Component matching BasicChargeAccordianCard pattern
interface InfoItemProps {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  iconColor?: string;
  iconBgColor?: string | ((theme: Theme) => string);
}

export const InfoItem = ({
  icon,
  label,
  value,
  iconColor = 'primary.main',
  iconBgColor = (theme) => varAlpha(theme.palette.primary.mainChannel, 0.08),
}: InfoItemProps) => (
  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
    <Box
      sx={{
        width: 40,
        height: 40,
        borderRadius: 1.5,
        bgcolor: iconBgColor,
        color: iconColor,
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
        component="div"
        sx={{ fontWeight: 600, color: 'text.primary', wordBreak: 'break-word' }}
      >
        {value || 'N/A'}
      </Typography>
    </Box>
  </Box>
);

const ViewHomeworkDetails = ({
  homework,
  isLoading,
}: {
  homework: IHomework | null;
  isLoading?: boolean;
}) => {
  if (isLoading) return <LearningTaskDetailsSkeleton />;
  if (!homework) {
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
            No homework details available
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
                value: homework.subjectName || homework.subject || 'N/A',
              },
              {
                label: 'Class',
                value:
                  [
                    homework.standardName || homework.class,
                    homework.divisionMeta?.divisionName ||
                      homework.divisionSchedules?.[0]?.divisionName ||
                      homework.divisionMeta?.divisionId,
                  ]
                    .filter(Boolean)
                    .join(' - ') || 'N/A',
              },
              {
                label: 'Chapter',
                value: homework.chapterName || homework.chapter || 'N/A',
              },
              {
                label: 'Submit Via',
                value:
                  SubmissionType[homework.submissionType as number] ||
                  homework.submissionType ||
                  'N/A',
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
          <HomeworkOverview homework={homework} />
        </Box>
      </Scrollbar>
    </Box>
  );
};

export default ViewHomeworkDetails;
