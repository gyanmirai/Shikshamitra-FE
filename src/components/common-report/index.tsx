import { useTheme } from '@mui/material/styles';
import { useState, useEffect, useCallback } from 'react';
import { EmptyContent } from 'src/components/empty-content';
import { Box, Card, Stack, Typography, CircularProgress } from '@mui/material';

import LeftPanel from './LeftPanel';
import RightPanel from './RightPanel';
import MiddlePanel from './MiddlePanel';
import { MobileReportPicker } from './MobileReportPicker';

import type { ReportCategory, ReportSubCategory } from './types';

interface CommonReportProps {
  categories: ReportCategory[];
  subCategories: ReportSubCategory[];
  initialReportId?: string;
  isLoading?: boolean;
  emptyText?: string;
  animateSelection?: boolean;
  fitConfiguration?: boolean;
  synchronizeSelection?: boolean;
  onReportChange?: (report: ReportSubCategory | null) => void;
}

export default function CommonReport({
  categories,
  subCategories,
  initialReportId,
  isLoading = false,
  emptyText = 'No reports available.',
  animateSelection = false,
  fitConfiguration = false,
  synchronizeSelection = false,
  onReportChange,
}: CommonReportProps) {
  const theme = useTheme();

  const initialCategoryId = subCategories.find(
    (report) => report.id === initialReportId
  )?.categoryId;
  const [categoryId, setCategoryId] = useState(initialCategoryId ?? categories[0]?.id ?? '');
  const [reportId, setReportId] = useState<string | null>(initialReportId ?? null);
  useEffect(() => {
    if (!synchronizeSelection || !initialReportId || !initialCategoryId) return;
    setCategoryId(initialCategoryId);
    setReportId(initialReportId);
  }, [initialCategoryId, initialReportId, synchronizeSelection]);
  const selectedCategory =
    categories.find((category) => category.id === categoryId)?.id ?? categories[0]?.id ?? '';
  const selectedReport =
    subCategories.find(
      (report) => report.id === reportId && report.categoryId === selectedCategory
    ) ?? null;

  const selectCategory = useCallback(
    (id: string) => {
      setCategoryId(id);
      setReportId(null);
      onReportChange?.(null);
    },
    [onReportChange]
  );

  const selectReport = useCallback(
    (report: ReportSubCategory | null) => {
      setReportId(report?.id ?? null);
      onReportChange?.(report);
    },
    [onReportChange]
  );

  if (isLoading) {
    return (
      <Box sx={{ height: '100%', display: 'grid', placeItems: 'center', minHeight: 320 }}>
        <Stack spacing={2} alignItems="center">
          <CircularProgress size={28} />
          <Typography variant="body2" color="text.secondary">
            Loading reports...
          </Typography>
        </Stack>
      </Box>
    );
  }

  if (categories.length === 0) {
    return <EmptyContent title={emptyText} />;
  }

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0 }}>
      <Card
        sx={{
          flexGrow: 1,
          minHeight: 0,
          display: 'flex',
          overflow: 'hidden',
          borderRadius: 2,
          boxShadow: theme.shadows[3],
        }}
      >
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', lg: 'row' },
            width: '100%',
            height: '100%',
            minWidth: 0,
            minHeight: 0,
            overflowY: { xs: fitConfiguration ? 'hidden' : 'auto', lg: 'hidden' },
          }}
        >
          <Box sx={{ display: { xs: 'block', lg: 'none' }, flexShrink: 0 }}>
            <MobileReportPicker
              categories={categories}
              reports={subCategories}
              selectedCategory={selectedCategory}
              selectedReport={selectedReport}
              onSelectCategory={selectCategory}
              onSelectReport={selectReport}
            />
          </Box>
          <Box
            sx={{
              display: { xs: 'none', lg: 'block' },
              width: 260,
              flexShrink: 0,
              height: '100%',
              borderRight: '1px solid',
              borderColor: 'divider',
            }}
          >
            <LeftPanel
              categories={categories}
              selectedCategory={selectedCategory}
              onSelectCategory={selectCategory}
            />
          </Box>
          <Box
            sx={{
              display: { xs: 'none', lg: 'block' },
              width: 320,
              flexShrink: 0,
              height: '100%',
              borderRight: '1px solid',
              borderColor: 'divider',
            }}
          >
            <MiddlePanel
              selectedCategory={selectedCategory}
              selectedReport={selectedReport}
              onSelectReport={selectReport}
              subCategories={subCategories}
              animateSelection={animateSelection}
            />
          </Box>
          <Box
            key={animateSelection ? (selectedReport?.id ?? selectedCategory) : undefined}
            sx={{
              flex: 1,
              height: { xs: 'auto', lg: '100%' },
              minWidth: 0,
              minHeight: 0,
              ...(fitConfiguration && { display: 'flex', flexDirection: 'column' }),
            }}
          >
            <RightPanel selectedReport={selectedReport} fitContent={fitConfiguration} />
          </Box>
        </Box>
      </Card>
    </Box>
  );
}
