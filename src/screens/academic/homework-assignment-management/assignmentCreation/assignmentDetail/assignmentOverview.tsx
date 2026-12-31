import type { LabelColor } from 'src/components/label';

import { Label } from 'src/components/label';
import { Scrollbar } from 'src/components/scrollbar';
import { sanitizeHtml } from 'src/utils/sanitize-html';
import { AssignmentStatus, ASSIGNMENT_STATUS_LABELS } from 'src/enums/assignment';
import {
  TaskTimeline,
  TaskDocuments,
} from 'src/screens/academic/homework-assignment-management/LearningTaskDetails';
import {
  Box,
  Grid,
  Card,
  Chip,
  Badge,
  Avatar,
  Divider,
  Typography,
  CardContent,
} from '@mui/material';
import TeacherHoverProfile from 'src/screens/academic/curriculum-management/subjectAssignment/component/viewDetailComponents/TeacherHoverProfile';

import type { IAssignment } from '../type';

const ASSIGNMENT_STATUS_COLORS: Record<AssignmentStatus, LabelColor> = {
  [AssignmentStatus.Draft]: 'default',
  [AssignmentStatus.Published]: 'success',
  [AssignmentStatus.Closed]: 'warning',
};

const AssignmentOverview = ({ assignment }: { assignment: IAssignment }) => (
  <Box sx={{ height: '100%' }}>
    <Grid container spacing={1}>
      <Grid size={{ xs: 12, md: 8 }}>
        <Card
          sx={{
            height: '100%',
            mx: 'auto',
            boxShadow: 'var(--shadows-10)',
            borderRadius: 2,
            ml: 1,
          }}
        >
          <CardContent sx={{ p: 2.5 }}>
            {/* Title + Status */}
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                mb: 2,
              }}
            >
              <Typography variant="subtitle1" fontWeight={700}>
                {assignment?.title}
              </Typography>
              <Label variant="soft" color={ASSIGNMENT_STATUS_COLORS[assignment.status]}>
                {ASSIGNMENT_STATUS_LABELS[assignment.status]}
              </Label>
            </Box>

            {/* Description */}
            <Box sx={{ mb: 2.5 }}>
              <Typography
                variant="overline"
                sx={{ color: 'text.secondary', letterSpacing: 1.5, display: 'block', mb: 1 }}
              >
                Description
              </Typography>
              <Box
                sx={{
                  borderLeft: '3px solid',
                  borderColor: 'primary.main',
                  pl: 1.5,
                  py: 0.5,
                }}
              >
                <Scrollbar sx={{ maxHeight: 150 }}>
                  <Typography
                    variant="body2"
                    color="text.primary"
                    component="div"
                    sx={{
                      textAlign: 'justify',
                      lineHeight: 1.7,
                      '& p': { margin: 0 },
                      '& ul, & ol': { paddingLeft: 2 },
                    }}
                    // eslint-disable-next-line react/no-danger
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(assignment?.description) }}
                  />
                </Scrollbar>
              </Box>
            </Box>

            {/* Document */}
            <Box sx={{ mb: 2.5 }}>
              <Typography
                variant="overline"
                sx={{ color: 'text.secondary', letterSpacing: 1.5, display: 'block', mb: 1 }}
              >
                Document
              </Typography>
              <TaskDocuments task={assignment} />
            </Box>

            {/* Assigned Students */}
            {Boolean(assignment?.students?.length) && (
              <Box>
                <Typography
                  variant="overline"
                  sx={{ color: 'text.secondary', letterSpacing: 1.5, display: 'block', mb: 1 }}
                >
                  Assigned Students
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {assignment?.students?.map((student, index) => (
                    <Chip
                      key={index}
                      avatar={<Avatar alt={student} />}
                      label={student}
                      variant="outlined"
                      sx={{
                        borderRadius: 1,
                        '& .MuiChip-avatar': { width: 24, height: 24, marginLeft: '4px' },
                      }}
                    />
                  ))}
                </Box>
              </Box>
            )}
          </CardContent>
        </Card>
      </Grid>

      <Grid size={{ xs: 12, md: 4 }}>
        <Card sx={{ height: '100%', boxShadow: 'var(--shadows-10)', borderRadius: 2, mr: 1 }}>
          <Scrollbar sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5 }}>
              {/* Timeline */}
              <TaskTimeline task={assignment} />

              <Divider sx={{ mb: 2.5 }} />

              {/* Created By */}
              <Box>
                <Typography
                  variant="overline"
                  sx={{ color: 'text.secondary', letterSpacing: 1.5, display: 'block', mb: 1.5 }}
                >
                  Created By
                </Typography>
                {typeof assignment?.createdBy === 'string' ? (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Avatar sx={{ width: 36, height: 36 }}>
                      {(assignment.createdBy as unknown as string)?.[0]?.toUpperCase()}
                    </Avatar>
                    <Typography variant="body2" fontWeight={600}>
                      {assignment.createdBy as unknown as string}
                    </Typography>
                  </Box>
                ) : (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <TeacherHoverProfile
                      avatarComp={
                        <Badge
                          key={assignment?.createdBy?.status}
                          overlap="circular"
                          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                          badgeContent={
                            <Box
                              sx={{
                                width: 12,
                                height: 12,
                                borderRadius: '50%',
                                border: '2px solid',
                                borderColor: 'background.paper',
                                bgcolor:
                                  assignment?.createdBy?.status === 'Active'
                                    ? 'success.main'
                                    : assignment?.createdBy?.status === 'Inactive'
                                      ? 'warning.main'
                                      : assignment?.createdBy?.status === 'Left'
                                        ? 'error.main'
                                        : assignment?.createdBy?.status === 'Retired'
                                          ? 'grey.500'
                                          : 'grey.300',
                              }}
                            />
                          }
                        >
                          <Avatar
                            src={assignment.createdBy.avatarUrl}
                            alt={assignment.createdBy.fullName}
                            sx={{ width: 36, height: 36, cursor: 'pointer' }}
                          />
                        </Badge>
                      }
                      teacher={{
                        name: assignment?.createdBy?.fullName,
                        avatarUrl: assignment?.createdBy?.avatarUrl,
                        designation: assignment?.createdBy?.designation,
                        department: assignment?.createdBy?.department,
                        class: assignment?.createdBy?.class,
                        status: assignment?.createdBy?.status,
                        division: assignment?.createdBy?.division,
                        dailyStatus: assignment?.createdBy?.dailyStatus,
                        email: assignment?.createdBy?.email,
                        experience: assignment?.createdBy?.experience,
                        qualification: assignment?.createdBy?.qualification,
                        subjects: assignment?.createdBy?.subjects,
                      }}
                    />
                    <Box>
                      <Typography variant="body2" fontWeight={600}>
                        {assignment?.createdBy?.fullName}
                      </Typography>
                      {assignment?.createdBy?.department && (
                        <Typography variant="caption" color="text.secondary">
                          {assignment?.createdBy?.department}
                        </Typography>
                      )}
                    </Box>
                  </Box>
                )}
              </Box>
            </CardContent>
          </Scrollbar>
        </Card>
      </Grid>
    </Grid>
  </Box>
);

export default AssignmentOverview;
