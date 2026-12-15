import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { FormSectionCard } from 'src/components/form-section-card';
import {
  Box,
  Stack,
  Table,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  Typography,
} from '@mui/material';

type Change = {
  label: string;
  kind: 'added' | 'removed' | 'changed';
  before?: string | null;
  after?: string | null;
};

const kinds = {
  added: { label: 'Added', color: 'success' },
  changed: { label: 'Changed', color: 'info' },
  removed: { label: 'Removed', color: 'error' },
} as const;

function summaryOf(changes: Change[]) {
  const counts = { added: 0, changed: 0, removed: 0 };
  changes.forEach(({ kind }) => {
    counts[kind] += 1;
  });
  return Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([kind, count]) => `${count} ${kind}`)
    .join(' · ');
}

export function ReviewChanges({
  changes,
  itemHeading = 'Item',
  detailsHeading = 'Details',
}: {
  changes: Change[];
  itemHeading?: string;
  detailsHeading?: string;
}) {
  return (
    <FormSectionCard
      title="What changed"
      icon={GlobalIcons.history}
      description={summaryOf(changes)}
      contentSpacing={1}
      sx={{ minWidth: 0, p: 1.5 }}
    >
      {changes.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No changes to review.
        </Typography>
      ) : (
        <Table
          size="small"
          aria-label="Proposed changes"
          sx={{
            tableLayout: 'fixed',
            '& .MuiTableCell-root': {
              py: 0.5,
              px: { xs: 0.75, sm: 1.25 },
              whiteSpace: 'normal',
              overflowWrap: 'anywhere',
              verticalAlign: 'top',
            },
            '& .MuiTableCell-head': { bgcolor: 'background.neutral', color: 'text.primary' },
            '& .MuiTableCell-body': { borderColor: 'divider', borderBottomStyle: 'solid' },
            '& .MuiTableRow-root:last-of-type .MuiTableCell-body': { borderBottom: 0 },
          }}
        >
          <TableHead>
            <TableRow>
              <TableCell scope="col" sx={{ width: { xs: '36%', sm: '35%' } }}>
                {itemHeading}
              </TableCell>
              <TableCell scope="col" sx={{ width: { xs: 72, sm: '22%' } }}>
                Change
              </TableCell>
              <TableCell scope="col">{detailsHeading}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {changes.map(({ label, kind, before, after }, index) => (
              <TableRow key={`${label}-${index}`}>
                <TableCell component="th" scope="row">
                  <Typography variant="subtitle2">{label}</Typography>
                </TableCell>
                <TableCell>
                  <Label color={kinds[kind].color}>{kinds[kind].label}</Label>
                </TableCell>
                <TableCell>
                  {kind === 'changed' ? (
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      spacing={0.75}
                      useFlexGap
                      flexWrap="wrap"
                    >
                      {[
                        { caption: 'Before', value: before },
                        { caption: 'After', value: after },
                      ].map(
                        ({ caption, value }) =>
                          value != null && (
                            <Box key={caption} sx={{ minWidth: 0, flex: { sm: '1 1 100px' } }}>
                              <Typography display="block" variant="caption" color="text.secondary">
                                {caption}
                              </Typography>
                              <Typography variant="body2">{value}</Typography>
                            </Box>
                          )
                      )}
                    </Stack>
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      {kind === 'added' ? after : before}
                    </Typography>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </FormSectionCard>
  );
}
