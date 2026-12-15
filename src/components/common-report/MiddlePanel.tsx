import { useState } from 'react';
import { Icon } from '@iconify/react';
import { motion, AnimatePresence } from 'framer-motion';
import { EmptyContent } from 'src/components/empty-content';
import { Box, Paper, Stack, TextField, useMediaQuery, InputAdornment } from '@mui/material';

import { Scrollbar } from '../scrollbar';
import { ReportChoiceCard } from './ReportChoiceCard';
import { reportCardVariants, reportListVariants } from './report-selection-motion';

import type { ReportSubCategory } from './types';

interface MiddlePanelProps {
  selectedCategory: string;
  selectedReport: ReportSubCategory | null;
  onSelectReport: (report: ReportSubCategory) => void;
  subCategories: ReportSubCategory[];
  animateSelection?: boolean;
}

export default function MiddlePanel({
  selectedCategory,
  selectedReport,
  onSelectReport,
  subCategories = [],
  animateSelection = false,
}: MiddlePanelProps) {
  const [search, setSearch] = useState('');
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

  const filteredSubCategories = subCategories.filter((sub) => sub.categoryId === selectedCategory);

  const filteredSubCategoriesBySearch = filteredSubCategories.filter((sub) =>
    sub.name.toLowerCase().includes(search.toLowerCase())
  );
  const visibleReports = search ? filteredSubCategoriesBySearch : filteredSubCategories;
  const results = visibleReports.length ? (
    visibleReports.map((report) => {
      const card = (
        <ReportChoiceCard
          key={report.id}
          report={report}
          selected={selectedReport?.id === report.id}
          onSelect={onSelectReport}
        />
      );
      return reduceMotion ? (
        card
      ) : (
        <motion.div key={report.id} variants={reportCardVariants}>
          {card}
        </motion.div>
      );
    })
  ) : (
    <EmptyContent
      title={search ? 'No reports match your search' : 'No reports available in this category'}
      sx={{ py: 2 }}
    />
  );

  return (
    <Paper
      elevation={0}
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.default',
      }}
    >
      <Box
        sx={{
          p: 1.5,
          bgcolor: 'background.paper',
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <TextField
          fullWidth
          size="small"
          label="Search reports"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Icon icon="eva:search-fill" />
              </InputAdornment>
            ),
          }}
        />
      </Box>

      <Scrollbar fillContent sx={{ flexGrow: 1, overflowY: 'auto', p: 1.5 }}>
        {reduceMotion ? (
          <Stack sx={{ flexGrow: 1 }}>{results}</Stack>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={animateSelection ? selectedCategory : `${selectedCategory}:${search}`}
              variants={reportListVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}
            >
              {results}
            </motion.div>
          </AnimatePresence>
        )}
      </Scrollbar>
    </Paper>
  );
}
