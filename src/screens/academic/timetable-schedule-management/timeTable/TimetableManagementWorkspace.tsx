'use client';

import Tab from '@mui/material/Tab';
import Box from '@mui/material/Box';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { CustomTabs } from 'src/components/custom-tabs';
import { academicPaths } from 'src/constants/academic-menu';
import { useRouter, useSearchParams } from 'next/navigation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import TimeTableGrid from './newTimetable';
import { DailyTimetablePanel } from './daily/DailyTimetablePanel';

const views = [
  { id: 'weekly', label: 'Weekly timetable', icon: GlobalIcons.calendar },
  { id: 'class', label: 'By Class', icon: GlobalIcons.admissionInterest },
  { id: 'teacher', label: 'By Teacher', icon: GlobalIcons.studentProfile },
] as const;

export function TimetableManagementWorkspace() {
  const current = useSearchParams();
  const router = useRouter();
  const viewParam = current.get('view');
  const view = viewParam === 'class' || viewParam === 'teacher' ? viewParam : 'weekly';
  const path = academicPaths.timetable.management;

  function href(changes: Record<string, string | null>) {
    const params = new URLSearchParams(current.toString());
    Object.entries(changes).forEach(([key, value]) => {
      if (value) params.set(key, value);
      else params.delete(key);
    });
    const query = params.toString();
    return query ? `${path}?${query}` : path;
  }

  const tabs = (
    <CustomTabs
      aria-label="Timetable views"
      density="compact"
      variant="scrollable"
      value={view}
      sx={{ mb: 1.5, borderRadius: 1 }}
    >
      {views.map(({ id, label, icon }) => (
        <Tab
          key={id}
          value={id}
          id={`timetable-tab-${id}`}
          aria-controls="timetable-panel"
          component={RouterLink}
          href={href({ view: id === 'weekly' ? null : id })}
          scroll={false}
          label={label}
          icon={<Iconify icon={icon} width={18} />}
          iconPosition="start"
        />
      ))}
    </CustomTabs>
  );

  if (view === 'weekly') return <TimeTableGrid workspaceTabs={tabs} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: { md: 1 }, minWidth: 0, minHeight: 0 }}>
      <CustomBreadcrumbs
        sx={{ mb: 1, flexShrink: 0 }}
        heading="Timetable Management"
        links={[
          { name: 'Academics', href: academicPaths.dashboard },
          { name: 'Timetable' },
          { name: 'Timetable Management' },
        ]}
      />
      {tabs}
      <Box
        role="tabpanel"
        id="timetable-panel"
        aria-labelledby={`timetable-tab-${view}`}
        sx={{ display: 'flex', flexDirection: 'column', flex: { md: 1 }, minWidth: 0, minHeight: 0 }}
      >
        <DailyTimetablePanel
          view={view}
          dateParam={current.get('date')}
          standardParam={current.get('standardId')}
          onDateChange={(date) => router.push(href({ date }), { scroll: false })}
          onStandardChange={(standardId) => router.push(href({ standardId }), { scroll: false })}
        />
      </Box>
    </Box>
  );
}
