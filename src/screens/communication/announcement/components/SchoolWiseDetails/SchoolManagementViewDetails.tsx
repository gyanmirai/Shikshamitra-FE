'use client';

import React, { memo } from 'react';
import { Grid, Stack, Typography } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { Scrollbar } from 'src/components/scrollbar';
import { FormSectionCard } from 'src/components/form-section-card';
import { channelLabel } from 'src/redux/communication/communicationMappers';

import SchoolWiseAnnouncementDetailCard from './SchoolWiseAnnouncementDetails2';
import SchoolWiseAnnouncementDetailsInfoCard from './SchoolWiseAnnouncementDetailsInfoCard';

import type { ISchoolWiseAnnouncement } from '../../type';

interface Props {
  announcement: ISchoolWiseAnnouncement | null;
}

const SchoolManagementViewDetails = ({ announcement }: Props) => (
  <Scrollbar sx={{ height: '100%', minHeight: 0, p: { xs: 2, sm: 3 } }}>
    <Stack spacing={2}>
      <SchoolWiseAnnouncementDetailsInfoCard announcement={announcement} />
      <SchoolWiseAnnouncementDetailCard announcement={announcement} />
      {!!announcement?.channelFormats?.length && (
        <FormSectionCard
          title="Channel Format"
          icon={GlobalIcons.sendNotification}
          descriptionTooltip="Custom formats saved for this announcement."
        >
          <Grid container spacing={2}>
            {announcement.channelFormats.map((format) => (
              <Grid key={format.channel} size={{ xs: 12, md: 6 }}>
                <Stack spacing={0.5}>
                  <Typography variant="subtitle2">{channelLabel(format.channel)}</Typography>
                  {format.subject && <Typography variant="body2">{format.subject}</Typography>}
                  {format.body && (
                    <Typography
                      variant="body2"
                      sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                    >
                      {format.body}
                    </Typography>
                  )}
                </Stack>
              </Grid>
            ))}
          </Grid>
        </FormSectionCard>
      )}
    </Stack>
  </Scrollbar>
);

/**
 * Memoization Justification:
 * Component is a container for multiple detail cards. Memoizing prevents re-renders
 * when the parent state changes unless the announcement object itself changes.
 */
export default memo(SchoolManagementViewDetails);
