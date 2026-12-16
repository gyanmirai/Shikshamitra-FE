'use client';

import type { EmployeeApplication } from 'src/redux/hr/employeeOnboardingApi';

import dayjs from 'dayjs';
import { Iconify } from 'src/components/iconify';
import { Box, Card, Chip, Grid, Stack, Avatar, Divider, Typography } from '@mui/material';

import { workAssignmentText, type EmployeeWorkAssignment } from './work-assignment';

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-';
  }

  const parsedDate = dayjs(value);

  return parsedDate.isValid() ? parsedDate.format('DD MMM YYYY') : '-';
};
export function FinalizeApplicationReview({
  application,
  workAssignment,
}: {
  application: EmployeeApplication;
  workAssignment: EmployeeWorkAssignment;
}) {
  return (
    <>
      {' '}
      <Grid size={{ xs: 12, md: 6 }}>
        <Card
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: 2,
            height: '100%',
            bgcolor: 'background.paper',
            borderColor: 'divider',
          }}
        >
          <Stack spacing={2}>
            <Stack direction="row" spacing={2} alignItems="center">
              <Avatar
                sx={{
                  width: 48,
                  height: 48,
                  fontSize: '1.125rem',
                  fontWeight: 600,
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                }}
              >
                {(application.fullName || 'C')
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 2)}
              </Avatar>
              <Stack spacing={0.25}>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  fontWeight={500}
                  textTransform="uppercase"
                  letterSpacing="0.05em"
                >
                  Candidate
                </Typography>
                <Typography variant="subtitle1" fontWeight={600}>
                  {application.fullName || '-'}
                </Typography>
              </Stack>
            </Stack>

            <Divider />

            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Iconify
                  icon="lucide:mail"
                  width={16}
                  sx={{ color: 'text.secondary', flexShrink: 0 }}
                />
                <Typography variant="body2" color="text.primary" sx={{ wordBreak: 'break-all' }}>
                  {application.email || '-'}
                </Typography>
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                <Iconify
                  icon="lucide:phone"
                  width={16}
                  sx={{ color: 'text.secondary', flexShrink: 0 }}
                />
                <Typography variant="body2" color="text.primary">
                  {application.mobileNo || '-'}
                </Typography>
              </Stack>
            </Stack>
          </Stack>
        </Card>
      </Grid>
      <Grid size={{ xs: 12, md: 6 }}>
        <Card
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: 2,
            height: '100%',
            bgcolor: 'background.paper',
            borderColor: 'divider',
          }}
        >
          <Stack spacing={2}>
            <Typography
              variant="caption"
              color="text.secondary"
              fontWeight={500}
              textTransform="uppercase"
              letterSpacing="0.05em"
            >
              Application Details
            </Typography>

            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Box
                  sx={{
                    width: 32,
                    height: 32,
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    bgcolor: 'action.selected',
                    border: '1px solid',
                    borderColor: 'divider',
                    flexShrink: 0,
                  }}
                >
                  <Iconify icon="lucide:briefcase" width={16} sx={{ color: 'text.secondary' }} />
                </Box>
                <Stack spacing={0.25}>
                  <Typography variant="caption" color="text.secondary">
                    Position
                  </Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {application.positionAppliedFor || '-'}
                  </Typography>
                </Stack>
              </Stack>

              <Stack direction="row" spacing={1.5} alignItems="center">
                <Box
                  sx={{
                    width: 32,
                    height: 32,
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    bgcolor: 'action.selected',
                    border: '1px solid',
                    borderColor: 'divider',
                    flexShrink: 0,
                  }}
                >
                  <Iconify icon="lucide:building-2" width={16} sx={{ color: 'text.secondary' }} />
                </Box>
                <Stack spacing={0.25}>
                  <Typography variant="caption" color="text.secondary">
                    Organization / work assignment
                  </Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {workAssignmentText({ ...application, workAssignment })}
                  </Typography>
                </Stack>
              </Stack>

              <Stack direction="row" spacing={1.5} alignItems="center">
                <Box
                  sx={{
                    width: 32,
                    height: 32,
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    bgcolor: 'action.selected',
                    border: '1px solid',
                    borderColor: 'divider',
                    flexShrink: 0,
                  }}
                >
                  <Iconify icon="lucide:calendar" width={16} sx={{ color: 'text.secondary' }} />
                </Box>
                <Stack spacing={0.25}>
                  <Typography variant="caption" color="text.secondary">
                    Submitted
                  </Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {formatDate(application.submittedAt)}
                  </Typography>
                </Stack>
              </Stack>
            </Stack>
          </Stack>
        </Card>
      </Grid>
      <Grid size={{ xs: 12 }}>
        <Card
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: 2,
            borderColor: 'divider',
          }}
        >
          <Stack spacing={2}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Iconify icon="lucide:history" width={18} sx={{ color: 'text.secondary' }} />
              <Typography variant="subtitle2" fontWeight={600}>
                Submitted Experience
              </Typography>
            </Stack>

            {(application.workExperiences || []).length ? (
              <Grid container spacing={1.5}>
                {application.workExperiences?.map((experience, index) => (
                  <Grid
                    key={`${experience.mediumStageName || 'exp'}-${index}`}
                    size={{ xs: 12, sm: 6 }}
                  >
                    <Card
                      variant="outlined"
                      sx={{
                        p: 1.5,
                        borderRadius: 1.5,
                        bgcolor: 'background.neutral',
                        borderColor: 'divider',
                      }}
                    >
                      <Stack spacing={1}>
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="flex-start"
                          spacing={1}
                        >
                          <Typography variant="subtitle2" fontWeight={600}>
                            {experience.mediumStageName || '-'}
                          </Typography>
                          {experience.designation && (
                            <Chip
                              label={experience.designation}
                              size="small"
                              variant="outlined"
                              color="info"
                              sx={{ height: 20, fontSize: '0.65rem', fontWeight: 600 }}
                            />
                          )}
                        </Stack>

                        <Stack spacing={0.5}>
                          {experience.department && (
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              display="flex"
                              alignItems="center"
                              gap={1}
                            >
                              <Iconify icon="lucide:layers" width={12} />
                              {experience.department}
                            </Typography>
                          )}
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            display="flex"
                            alignItems="center"
                            gap={1}
                          >
                            <Iconify icon="lucide:calendar" width={12} />
                            {[formatDate(experience.startDate), formatDate(experience.endDate)]
                              .filter((val) => val !== '-')
                              .join(' to ') || '-'}
                          </Typography>
                        </Stack>
                      </Stack>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No work experience was submitted in the application.
              </Typography>
            )}
          </Stack>
        </Card>
      </Grid>
    </>
  );
}
