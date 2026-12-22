import { useMemo, useState } from 'react';
import { Scrollbar } from 'src/components/scrollbar';
import { motion, AnimatePresence } from 'framer-motion';
import { EmptyContent } from 'src/components/empty-content';
import { Box, Chip, Stack, Typography } from '@mui/material';
import { DashboardCard } from 'src/components/dashboard-card/dashboard-card';

import {
  type FilterType,
  CommunicationCard,
  type CommunicationItem,
} from './employee-communication-card';

const enterCurve = [0.22, 1, 0.36, 1] as const;

const staggerContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.04 } },
};

const slideUpItem = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.26, ease: enterCurve } },
};

const cardVariant = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.24, ease: enterCurve } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.15, ease: 'easeIn' as const } },
};

const EmployeeCommunication = ({ employee }: any) => {
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');

  const communications: CommunicationItem[] = useMemo(
    () => [
      {
        id: '1',
        title: 'Mandatory Staff Safety Drill — All Hands Required',
        category: 'General',
        priority: 'URGENT',
        type: 'GENERAL',
        by: 'Principal R. Mehta',
        forGroup: 'All Staff',
        time: 'Today, 9:15 AM',
        preview:
          'All staff members are required to be present on the ground floor by 11:00 AM today for a mandatory fire safety drill. Attendance will be recorded. Please ensure your classrooms are left unlocked and students are handed to the nearest available teacher.',
        attachments: [
          { type: 'PDF', name: 'Safety_Protocol_2024.pdf' },
          { type: 'DOC', name: 'Evacuation_Map.docx' },
        ],
        isRead: false,
        requiresAck: true,
      },
      {
        id: '2',
        title: 'Annual Science Exhibition — Volunteer Coordination',
        category: 'Event',
        priority: 'NORMAL',
        type: 'EVENT',
        by: 'Mrs. S. Parikh',
        forGroup: 'Science Dept.',
        time: 'Yesterday, 4:00 PM',
        preview:
          'The Annual Science Exhibition is scheduled for March 28th. All science faculty are requested to submit their student project lists and coordinate with the lab assistant for equipment setup.',
        isRead: false,
        requiresAck: false,
        eventDate: '2024-03-28',
        eventTime: '10:00 AM',
        venue: 'School Hall B',
      },
      {
        id: '3',
        title: 'Revised Holiday Notice — Holi Celebration Extended',
        category: 'Notice',
        priority: 'NORMAL',
        type: 'NOTICE',
        by: 'Admin Office',
        forGroup: 'All Staff',
        time: '2 days ago',
        preview:
          'The school administration has decided to extend the Holi holiday by one additional day. School will reopen on April 2nd. Please plan accordingly and inform parents.',
        isRead: true,
        requiresAck: false,
      },
    ],
    []
  );

  const unreadCount = communications.filter((c) => !c.isRead).length;
  const pendingAckCount = communications.filter((c) => c.requiresAck).length;
  const todayEventsCount = communications.filter(
    (c) => c.type === 'EVENT' && c.time.toLowerCase().startsWith('today')
  ).length;

  const filtered = useMemo(() => {
    switch (activeFilter) {
      case 'announcements':
        return communications.filter((c) => c.type === 'GENERAL');
      case 'events':
        return communications.filter((c) => c.type === 'EVENT');
      case 'notices':
        return communications.filter((c) => c.type === 'NOTICE');
      case 'urgent':
        return communications.filter((c) => c.priority === 'URGENT');
      case 'unread':
        return communications.filter((c) => !c.isRead);
      default:
        return communications;
    }
  }, [activeFilter, communications]);

  const FILTER_TABS: {
    value: FilterType;
    label: string;
    dotColor?: string;
  }[] = [
    { value: 'all', label: 'All', dotColor: 'primary.main' },
    { value: 'announcements', label: 'Announcements', dotColor: 'text.secondary' },
    { value: 'events', label: 'Events', dotColor: 'text.secondary' },
  ];

  const actionRequired = filtered.filter((c) => c.requiresAck && !c.isRead);
  const rest = filtered.filter((c) => !actionRequired.find((a) => a.id === c.id));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 280px)' }}>
      <Scrollbar sx={{ flexGrow: 1, height: '100%' }}>
        <Box sx={{ pb: 1 }}>
          <motion.div variants={staggerContainer} initial="hidden" animate="show">
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
                gap: 1,
                mb: 1,
              }}
            >
              <motion.div variants={slideUpItem}>
                <DashboardCard
                  title="Unread messages"
                  value={unreadCount}
                  icon="solar:letter-linear"
                  color="primary.main"
                  bgColor="primary.lighter"
                />
              </motion.div>
              <motion.div variants={slideUpItem}>
                <DashboardCard
                  title="Pending acknowledgements"
                  value={pendingAckCount}
                  icon="solar:clock-circle-linear"
                  color="warning.main"
                  bgColor="warning.lighter"
                />
              </motion.div>
              <motion.div variants={slideUpItem}>
                <DashboardCard
                  title="Today's events"
                  value={todayEventsCount}
                  icon="solar:calendar-linear"
                  color="info.main"
                  bgColor="info.lighter"
                />
              </motion.div>
            </Box>
          </motion.div>

          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 1,
              mb: 1,
            }}
          >
            {FILTER_TABS.map((tab) => (
              <Chip
                key={tab.value}
                label={
                  <Stack direction="row" alignItems="center" spacing={0.5}>
                    {tab.dotColor && (
                      <Box
                        sx={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          bgcolor: tab.dotColor,
                        }}
                      />
                    )}
                    <span>{tab.label}</span>
                  </Stack>
                }
                onClick={() => setActiveFilter(tab.value)}
                variant={activeFilter === tab.value ? 'filled' : 'outlined'}
                color={
                  activeFilter === tab.value
                    ? tab.value === 'urgent'
                      ? 'error'
                      : 'primary'
                    : 'default'
                }
                size="small"
                sx={{
                  fontWeight: 600,
                  fontSize: '0.78rem',
                  borderRadius: 3,
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
              />
            ))}
          </Box>

          {actionRequired.length > 0 && (
            <Box mb={1}>
              <Typography
                variant="caption"
                fontWeight={800}
                sx={{
                  textTransform: 'uppercase',
                  color: 'text.secondary',
                  display: 'block',
                  mb: 1.5,
                }}
              >
                Action Required
              </Typography>
              <AnimatePresence mode="popLayout">
                {actionRequired.map((item, i) => (
                  <motion.div
                    key={item.id}
                    variants={cardVariant}
                    initial="hidden"
                    animate="show"
                    exit="exit"
                    style={{ transitionDelay: `${i * 50}ms` }}
                  >
                    <CommunicationCard item={item} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </Box>
          )}

          {rest.length > 0 && (
            <Box>
              {actionRequired.length > 0 && (
                <Typography
                  variant="caption"
                  fontWeight={800}
                  sx={{
                    textTransform: 'uppercase',
                    color: 'text.secondary',
                    display: 'block',
                    mb: 1.5,
                  }}
                >
                  All Communications
                </Typography>
              )}
              <AnimatePresence mode="popLayout">
                {rest.map((item, i) => (
                  <motion.div
                    key={item.id}
                    variants={cardVariant}
                    initial="hidden"
                    animate="show"
                    exit="exit"
                    style={{ transitionDelay: `${i * 50}ms` }}
                  >
                    <CommunicationCard item={item} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </Box>
          )}

          {filtered.length === 0 && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: enterCurve }}
            >
              <Box sx={{ mt: 6 }}>
                <EmptyContent
                  title="No communications found"
                  imgUrl="/assets/icons/empty/ic_content.svg"
                  description="Try a different filter or check back later."
                />
              </Box>
            </motion.div>
          )}
        </Box>
      </Scrollbar>
    </Box>
  );
};

export default EmployeeCommunication;
