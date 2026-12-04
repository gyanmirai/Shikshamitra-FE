import type { ReactNode } from 'react';

import { Box, Tab, Card } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { CustomTabs } from 'src/components/custom-tabs';
import { useResponsive } from 'src/hooks/use-responsive';

export function StudentProfileSectionLayout<Section extends string>({
  idPrefix,
  label,
  tabs,
  current,
  href,
  children,
}: {
  idPrefix: string;
  label: string;
  tabs: readonly { value: Section; label: string; icon: string }[];
  current: Section;
  href: (section: Section) => string;
  children: ReactNode;
}) {
  const desktop = useResponsive('up', 'lg');

  return (
    <Box
      sx={{
        display: 'grid',
        flex: 1,
        gap: 1,
        minHeight: 0,
        minWidth: 0,
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr)',
          lg: 'minmax(max-content, 19%) minmax(0, 1fr)',
        },
        gridTemplateRows: { xs: 'auto auto', lg: 'minmax(0, 1fr)' },
      }}
    >
      <Card variant="outlined" sx={{ minWidth: { xs: 0, lg: 240 }, borderRadius: 2 }}>
        <CustomTabs
          aria-label={label}
          orientation={desktop ? 'vertical' : 'horizontal'}
          variant={desktop ? 'standard' : 'scrollable'}
          scrollButtons={desktop ? false : 'auto'}
          allowScrollButtonsMobile
          value={current}
          slotProps={
            desktop
              ? {
                  scroller: { width: 1 },
                  flexContainer: { gap: 1 },
                  indicator: { visibility: 'hidden' },
                  tab: {
                    alignItems: 'center',
                    justifyContent: 'flex-start',
                    borderRadius: 1,
                    position: 'relative',
                    py: 1.5,
                  },
                  selected: {
                    bgcolor: 'action.hover',
                    '&::before': {
                      content: '""',
                      position: 'absolute',
                      insetBlock: 5,
                      insetInlineStart: 2,
                      width: 4,
                      bgcolor: 'primary.main',
                    },
                  },
                }
              : undefined
          }
          sx={{ minWidth: 0, borderRadius: 2, color: 'text.primary' }}
        >
          {tabs.map((tab) => (
            <Tab
              key={tab.value}
              id={`${idPrefix}-tab-${tab.value}`}
              aria-controls={`${idPrefix}-panel-${tab.value}`}
              value={tab.value}
              label={tab.label}
              icon={<Iconify icon={tab.icon} width={20} />}
              iconPosition="start"
              component={RouterLink}
              href={href(tab.value)}
              prefetch={false}
              scroll={false}
              sx={{ whiteSpace: 'nowrap', maxWidth: 'none' }}
            />
          ))}
        </CustomTabs>
      </Card>
      <Box
        role="tabpanel"
        id={`${idPrefix}-panel-${current}`}
        aria-labelledby={`${idPrefix}-tab-${current}`}
        sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0 }}
      >
        {children}
      </Box>
    </Box>
  );
}
