'use client';

import { useMemo } from 'react';
import { Box, Stack, LinearProgress } from '@mui/material';
import { EmptyContent } from 'src/components/empty-content';

import { AcademicDesignHeader } from './academic-design-header';
import { AcademicDesignSections } from './academic-design-sections';
import { AcademicDesignOverview } from './academic-design-overview';
import { AcademicDesignAttention } from './academic-design-attention';
import { AcademicDesignTeachingWeek } from './academic-design-teaching-week';
import { useAcademicDesignAttention } from './use-academic-design-attention';
import { orderDesignAreas, getDesignOverview } from './academic-design-model';
import { useAcademicDesignTeachingWeek } from './use-academic-design-teaching-week';
import { getAcademicInsightsDisplayAreas } from '../insights/academic-insights-model';
import { AcademicInsightsRequestState } from '../insights/components/academic-insights-request-state';

import type { useAcademicInsights } from '../insights/use-academic-insights';

export default function AcademicDesignScreen({
  query,
}: {
  query: ReturnType<typeof useAcademicInsights>;
}) {
  const { data, permissions } = query;
  const { areas, metrics } = useMemo(() => {
    if (!data) return { areas: [], metrics: [] };
    const ordered = orderDesignAreas(getAcademicInsightsDisplayAreas(data, permissions), data.role);
    return { areas: ordered, metrics: getDesignOverview(ordered, data.role) };
  }, [data, permissions]);
  const dashboardScope = {
    scope: query.attentionScope,
    role: data?.role,
    permissions: query.permissions,
    enabled: query.hasContext && query.authorized && !query.studentId && !query.isError,
  };
  const attention = useAcademicDesignAttention(dashboardScope);
  const teachingWeek = useAcademicDesignTeachingWeek(dashboardScope);
  const refresh = () => {
    if (query.hasContext && query.authorized) query.refetch();
    if (attention.visible && !attention.isFetching) attention.refetch();
    if (teachingWeek.visible && !teachingWeek.isFetching) teachingWeek.refetch();
  };
  return (
    <Stack data-testid="academic-image-dashboard" spacing={1} sx={{ pb: 2, minWidth: 0 }}>
      <AcademicDesignHeader query={query} refresh={refresh} />
      {query.isFetching && data && <LinearProgress aria-label="Refreshing academic insights" />}
      <AcademicInsightsRequestState query={query} onRetry={refresh} />
      {data && !query.isError && (
        <>
          <AcademicDesignOverview metrics={metrics} />
          {(attention.visible || teachingWeek.visible) && (
            <Box sx={{ containerType: 'inline-size', minWidth: 0 }}>
              <Box
                sx={{
                  display: 'grid',
                  gap: 1,
                  alignItems: 'start',
                  gridTemplateColumns: 'minmax(0, 1fr)',
                  ...(attention.visible &&
                    teachingWeek.visible && {
                      '@container (min-width: 940px)': {
                        gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 3fr)',
                      },
                    }),
                }}
              >
                <AcademicDesignAttention
                  attention={attention}
                  permissions={query.permissions}
                  scope={query.attentionScope}
                />
                <AcademicDesignTeachingWeek
                  key={teachingWeek.scopeKey}
                  week={teachingWeek}
                  permissions={query.permissions}
                  scope={query.attentionScope}
                />
              </Box>
            </Box>
          )}
          <AcademicDesignSections entries={areas} retry={refresh} refreshing={query.isFetching} />
          {!areas.length && (
            <EmptyContent
              title={data.students?.length ? 'Select a student' : 'No academic insights available'}
              description={
                data.students?.length
                  ? 'Choose a linked student to view their academic information.'
                  : 'No sections are available for your current permissions and academic scope.'
              }
              sx={{ minHeight: 320 }}
            />
          )}
        </>
      )}
    </Stack>
  );
}
