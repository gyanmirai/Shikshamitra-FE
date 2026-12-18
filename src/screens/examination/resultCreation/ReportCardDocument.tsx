import type { Ref } from 'react';
import type {
  ReportCardRow,
  ReportCardPilotResponse,
} from 'src/redux/academicAPI/ExaminationApi/ResultApi/reportCardPilotApi';

import { Label } from 'src/components/label';
import {
  Box,
  Stack,
  Table,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  Typography,
  TableContainer,
} from '@mui/material';

type Props = {
  contentRef: Ref<HTMLDivElement>;
  response: ReportCardPilotResponse;
  isDemo: boolean;
};

const formatMark = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

function SubjectMarks({ row, isComponent = false }: { row: ReportCardRow; isComponent?: boolean }) {
  return (
    <TableRow
      sx={{
        bgcolor: !isComponent && row.componentRows?.length ? 'action.hover' : undefined,
      }}
    >
      <TableCell component="th" scope="row">
        <Typography
          component="span"
          variant={isComponent ? 'body2' : 'subtitle2'}
          sx={{
            display: 'block',
            pl: isComponent ? { xs: 0.75, sm: 1.5 } : 0,
            borderLeft: isComponent ? 2 : 0,
            borderColor: 'divider',
          }}
        >
          {row.subject}
        </Typography>
        {!row.componentRows?.length && row.components.length > 0 && (
          <Typography variant="caption" color="text.secondary">
            {row.components.join(', ')}
          </Typography>
        )}
      </TableCell>
      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
        {row.obtained === null ? '—' : formatMark.format(row.obtained)} /{' '}
        {formatMark.format(row.maximum)}
      </TableCell>
      <TableCell align="center">{row.grade ?? '—'}</TableCell>
      <TableCell sx={{ color: row.status === 'Fail' ? 'error.main' : 'text.secondary' }}>
        {row.status}
      </TableCell>
    </TableRow>
  );
}

export function ReportCardDocument({ contentRef, response, isDemo }: Props) {
  const { card, publishedAt } = response;
  const status = isDemo
    ? 'Demo preview'
    : publishedAt
      ? 'Published report card'
      : 'Report card preview';
  const studentDetails = [
    ['Class', card.className],
    ['Division', card.divisionName],
    ['Term', card.termName],
  ];
  const results = [
    [
      'Total marks',
      `${formatMark.format(card.obtainedMarks)} / ${formatMark.format(card.totalMarks)}`,
    ],
    ['Percentage', `${formatMark.format(card.percentage)}%`],
    ['Overall grade', card.grade],
    ['Result', card.result],
  ];
  return (
    <Stack
      ref={contentRef}
      role="region"
      aria-label="Report card document"
      className="report-card-document"
      useFlexGap
      spacing={1.5}
      sx={{
        p: { xs: 1.5, sm: 2 },
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'divider',
        borderTop: 3,
        borderTopColor: 'primary.main',
        borderRadius: 1.5,
        overflowWrap: 'anywhere',
        fontVariantNumeric: 'tabular-nums',
        '@media print': {
          display: 'block',
          p: 0,
          border: 0,
          borderRadius: 0,
          bgcolor: 'common.white',
          color: 'common.black',
          '& > * + *': { mt: '14pt' },
          '& header, & .report-card-summary, & .report-card-remarks': { breakInside: 'avoid' },
          '& h4': { breakAfter: 'avoid' },
          '& .MuiTypography-root, & .MuiTableCell-root': { color: 'common.black' },
          '& .MuiTableCell-root': {
            p: '5pt 8pt',
            borderBottom: '0.5pt solid',
            borderColor: 'grey.400',
            fontSize: '10pt',
          },
          '& .MuiTableCell-head': {
            borderBottom: '1pt solid',
            borderColor: 'grey.600',
            bgcolor: 'grey.100',
          },
          '& thead': { display: 'table-header-group' },
          '& tbody, & tr': { breakInside: 'avoid' },
        },
      }}
    >
      <Box
        component="header"
        sx={{
          pb: 1.5,
          borderBottom: 1,
          borderColor: 'divider',
          '@media print': { pb: '10pt', borderColor: 'grey.600' },
        }}
      >
        <Stack
          direction="row"
          alignItems="flex-start"
          justifyContent="space-between"
          flexWrap="wrap"
          gap={1}
        >
          <Box>
            <Typography component="h3" variant="h5">
              Report Card
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {card.schoolName}
            </Typography>
          </Box>
          <Box sx={{ '@media print': { textAlign: 'right' } }}>
            <Label
              role="status"
              color={publishedAt && !isDemo ? 'success' : 'default'}
              sx={{
                '@media print': {
                  bgcolor: 'common.white',
                  color: 'common.black',
                  border: 1,
                  borderColor: 'grey.600',
                },
              }}
            >
              {status}
            </Label>
            {isDemo && (
              <Typography display="block" variant="caption" color="text.secondary">
                Sample student and marks
              </Typography>
            )}
          </Box>
        </Stack>
        <Box
          component="dl"
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: '2fr 1fr 1fr 1.25fr' },
            gap: { xs: 1, sm: 2 },
            m: 0,
            mt: 1.5,
            '@media print': { gridTemplateColumns: '2fr 1fr 1fr 1.25fr', mt: '12pt' },
          }}
        >
          <Box>
            <Typography component="dt" variant="caption" color="text.secondary">
              Student
            </Typography>
            <Typography component="dd" variant="subtitle1" sx={{ m: 0 }}>
              {card.studentName}
            </Typography>
          </Box>
          {studentDetails.map(([label, value]) => (
            <Box key={label}>
              <Typography component="dt" variant="caption" color="text.secondary">
                {label}
              </Typography>
              <Typography component="dd" variant="subtitle2" sx={{ m: 0 }}>
                {value}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>

      <Box component="section" aria-label="Subject performance">
        <Typography component="h4" variant="subtitle1" sx={{ mb: 0.75 }}>
          Subject performance
        </Typography>
        <TableContainer sx={{ '@media print': { overflow: 'visible' } }}>
          <Table
            size="small"
            aria-label="Report card subject marks"
            sx={{
              '& .MuiTableCell-root': { px: { xs: 0.625, sm: 1.5 }, py: 0.625 },
              '& .MuiTableCell-head': { bgcolor: 'background.neutral', fontWeight: 700 },
            }}
          >
            <TableHead>
              <TableRow>
                <TableCell scope="col">Subject</TableCell>
                <TableCell scope="col" align="right">
                  Marks
                </TableCell>
                <TableCell scope="col" align="center">
                  Grade
                </TableCell>
                <TableCell scope="col">Status</TableCell>
              </TableRow>
            </TableHead>
            {card.rows.map((row, rowIndex) => (
              <TableBody key={`${row.subjectId ?? row.subject}-${rowIndex}`}>
                <SubjectMarks row={row} />
                {row.componentRows?.map((component, componentIndex) => (
                  <SubjectMarks
                    key={`${component.subjectId ?? component.subject}-${componentIndex}`}
                    row={component}
                    isComponent
                  />
                ))}
              </TableBody>
            ))}
          </Table>
        </TableContainer>
      </Box>

      <Box component="section" aria-label="Overall result" className="report-card-summary">
        <Typography component="h4" variant="subtitle1" sx={{ mb: 0.75 }}>
          Overall result
        </Typography>
        <Box
          component="dl"
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'repeat(2, minmax(0, 1fr))',
              sm: 'repeat(4, minmax(0, 1fr))',
            },
            gap: { xs: 1.25, sm: 2 },
            m: 0,
            p: { xs: 1.25, sm: 1.5 },
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
            bgcolor: 'background.neutral',
            '@media print': {
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              borderRadius: 0,
              borderLeft: 0,
              borderRight: 0,
              borderColor: 'grey.500',
              bgcolor: 'common.white',
            },
          }}
        >
          {results.map(([label, value]) => (
            <Box key={label}>
              <Typography component="dt" variant="caption" color="text.secondary">
                {label}
              </Typography>
              <Typography component="dd" variant="h6" sx={{ m: 0 }}>
                {value}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>
      {card.remarks && (
        <Box component="section" aria-label="Remarks" className="report-card-remarks">
          <Typography component="h4" variant="subtitle1" sx={{ mb: 0.5 }}>
            Remarks
          </Typography>
          <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
            {card.remarks}
          </Typography>
        </Box>
      )}
    </Stack>
  );
}
