'use client';

import type { ReactNode } from 'react';

import Link from 'next/link';
import { useRef, useEffect } from 'react';
import { Box, Tab, Paper } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { CustomTabs } from 'src/components/custom-tabs';
import { FormSlider } from 'src/components/form-slider';

import { studentSetupViews, type StudentSetupView } from './student-setup-view';

type StudentSetupTaskNavigationProps = {
  activeView: StudentSetupView;
  getViewHref: (view: StudentSetupView) => string;
  actions?: ReactNode;
  onSelectView?: (view: StudentSetupView) => void;
};

export function StudentSetupTaskPanel({
  activeView,
  children,
}: {
  activeView: StudentSetupView;
  children: ReactNode;
}) {
  const index = studentSetupViews.findIndex((view) => view.value === activeView);
  const previousIndex = useRef(index);
  const slideFrom = previousIndex.current;

  useEffect(() => {
    previousIndex.current = index;
  }, [index]);

  return (
    <FormSlider
      step={index}
      stepKey={activeView}
      steps={studentSetupViews}
      appear={slideFrom !== index}
      isBackClick={index < slideFrom}
      containerProps={{
        sx: {
          p: 0,
          height: 'auto',
          minHeight: 0,
          minWidth: 0,
          flex: 1,
          display: 'flex',
          overflowX: 'clip',
        },
      }}
    >
      <Box
        role="tabpanel"
        id={`student-setup-${activeView}-panel`}
        aria-labelledby={`student-setup-${activeView}-tab`}
        sx={{ minWidth: 0, minHeight: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}
      >
        {children}
      </Box>
    </FormSlider>
  );
}

export default function StudentSetupTaskNavigation({
  activeView,
  getViewHref,
  actions,
  onSelectView,
}: StudentSetupTaskNavigationProps) {
  return (
    <Paper
      variant="outlined"
      sx={{
        flexShrink: 0,
        overflow: 'hidden',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
      }}
    >
      <CustomTabs
        value={activeView}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
        aria-label="Student setup tasks"
        sx={{ flex: '1 1 560px', minWidth: 0, '& .MuiTabs-flexContainer': { gap: 1 } }}
      >
        {studentSetupViews.map((view) => (
          <Tab
            key={view.value}
            component={Link}
            href={getViewHref(view.value)}
            onClick={(event) => {
              if (!onSelectView || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
                return;
              event.preventDefault();
              onSelectView(view.value);
            }}
            prefetch={false}
            value={view.value}
            id={`student-setup-${view.value}-tab`}
            aria-controls={`student-setup-${view.value}-panel`}
            icon={<Iconify icon={view.icon} width={20} />}
            iconPosition="start"
            label={view.label}
            sx={{ minHeight: 44, py: 1, textDecoration: 'none' }}
          />
        ))}
      </CustomTabs>
      {actions && <Box sx={{ p: 1, ml: 'auto', minWidth: 0, maxWidth: 1 }}>{actions}</Box>}
    </Paper>
  );
}
