import type { RootState } from 'src/redux/store';
import type { LibraryDashboardOverview } from 'src/redux/library/library-adapters';

import { useSelector } from 'react-redux';
import { RouterLink } from 'src/routes/components';
import { hasGrantedPermission } from 'src/utils/permissions';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Link, Stack, Typography, LinearProgress } from '@mui/material';
import { libraryPaths, libraryPermissions } from 'src/constants/library-menus';

import { rate, metric, hasSchoolDay, overdueValue } from './dashboard-date-values';

type Props = { overview: LibraryDashboardOverview; principal: boolean };
type Category = LibraryDashboardOverview['categoryDistribution'][number];
type Section = LibraryDashboardOverview['sectionInventory'][number];
type Book = LibraryDashboardOverview['popularBooks'][number];

const columns = {
  display: 'grid',
  gap: 1.5,
  gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'repeat(2, minmax(0,1fr))' },
};
const tableStyle = {
  width: 1,
  tableLayout: 'fixed',
  borderCollapse: 'collapse',
  typography: 'body2',
  '& th, & td': {
    py: 1,
    textAlign: 'right',
    borderBottom: 1,
    borderColor: 'divider',
    overflowWrap: 'anywhere',
    fontVariantNumeric: 'tabular-nums',
  },
  '& th:first-of-type': { textAlign: 'left', width: '48%', pr: 1 },
  '& thead th': { typography: 'caption', fontWeight: 600, color: 'text.secondary' },
  '& tbody th': { fontWeight: 500 },
  '& tbody tr:last-child > *': { borderBottom: 0 },
};

function Stock({ overview, principal }: Props) {
  const { stockTotals: stock, reservations, circulation, utilization, sectionInventory } = overview;
  const figures = [
    ['Available', metric(stock.availableCopies)],
    ['Issued', metric(stock.issuedCopies)],
    ['Reserved', metric(stock.reservedCopies)],
    ['Under repair', metric(stock.underRepairCopies)],
    ['Lost', metric(stock.lostCopies)],
    ['Damaged', metric(stock.damagedCopies)],
    [
      'Classroom custody',
      stock.inCustodyCopies == null ? 'Unavailable' : metric(stock.inCustodyCopies),
    ],
    ['In transit', stock.inTransitCopies == null ? 'Unavailable' : metric(stock.inTransitCopies)],
    ['Discarded', metric(stock.discardedCopies)],
    ['Active reservations', metric(reservations.activeReservations)],
    [
      'Expiring today',
      hasSchoolDay(overview) ? metric(reservations.expiringToday) : 'Not classified',
    ],
    ['Expired reservations', metric(reservations.expiredReservations)],
  ];
  if (principal) {
    const lowUse = sectionInventory.filter(
      (s: Section) =>
        s.copyCount != null &&
        s.copyCount > 0 &&
        s.utilizationRate != null &&
        s.utilizationRate <= 10
    );
    figures.push(
      ['Overdue books', overdueValue(circulation.overdueIssues, circulation)],
      [
        'Sections at 10% use or less',
        sectionInventory.length ? metric(lowUse.length) : 'Unavailable',
      ],
      ['Circulation rate', rate(utilization.circulationRate)]
    );
  }
  return (
    <FormSectionCard
      title="Stock & Reservations"
      description="Physical copies across academic years"
      sx={{ minWidth: 0, boxShadow: 'none' }}
    >
      <Stack spacing={1.5}>
        <Stack spacing={0.75}>
          <Typography variant="body2">
            Availability · <strong>{rate(utilization.availabilityRate)}</strong>
          </Typography>
          {utilization.availabilityRate != null && (
            <LinearProgress
              aria-label="Available copies"
              variant="determinate"
              value={utilization.availabilityRate}
              sx={{ height: 7, borderRadius: 1 }}
            />
          )}
        </Stack>
        <Box
          component="dl"
          sx={{
            m: 0,
            display: 'grid',
            gridTemplateColumns: { xs: 'repeat(2,minmax(0,1fr))', sm: 'repeat(3,minmax(0,1fr))' },
            gap: 1.5,
          }}
        >
          {figures.map(([label, value]) => (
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
      </Stack>
    </FormSectionCard>
  );
}

export function Inventory({ overview, principal }: Props) {
  const { categoryDistribution, sectionInventory, popularBooks } = overview;
  const books = useSelector((s: RootState) =>
    hasGrantedPermission(s.auth.permissions, libraryPermissions.allBooks)
  );
  return (
    <Box sx={columns}>
      <Stock overview={overview} principal={principal} />
      <FormSectionCard title="Books by Category" sx={{ minWidth: 0, boxShadow: 'none' }}>
        {categoryDistribution.length ? (
          <Box component="table" aria-label="Books by category" sx={tableStyle}>
            <thead>
              <tr>
                <th>Category</th>
                <th>Titles</th>
                <th>Copies</th>
              </tr>
            </thead>
            <tbody>
              {categoryDistribution.map((c: Category) => (
                <tr key={c.categoryId ?? c.categoryName}>
                  <th scope="row">{c.categoryName}</th>
                  <td>{metric(c.bookCount)}</td>
                  <td>{metric(c.copyCount)}</td>
                </tr>
              ))}
            </tbody>
          </Box>
        ) : (
          <Typography variant="body2">No category data available.</Typography>
        )}
      </FormSectionCard>
      <FormSectionCard
        title="Section Usage"
        description="Share of copies issued in each section"
        sx={{ minWidth: 0, boxShadow: 'none' }}
      >
        {sectionInventory.length ? (
          <Box component="table" aria-label="Section usage" sx={tableStyle}>
            <thead>
              <tr>
                <th>Section</th>
                <th>Issued / total</th>
                <th>In use</th>
              </tr>
            </thead>
            <tbody>
              {sectionInventory.map((s: Section) => (
                <tr key={s.sectionId ?? s.sectionName}>
                  <th scope="row">
                    {s.sectionName}
                    {s.copyCount != null &&
                      s.copyCount > 0 &&
                      s.utilizationRate != null &&
                      s.utilizationRate <= 10 && (
                        <Typography component="div" variant="caption" color="text.secondary">
                          Low usage
                        </Typography>
                      )}
                  </th>
                  <td>
                    {metric(s.issuedCopies)} / {metric(s.copyCount)}
                  </td>
                  <td>{rate(s.utilizationRate)}</td>
                </tr>
              ))}
            </tbody>
          </Box>
        ) : (
          <Typography variant="body2">No section data available.</Typography>
        )}
      </FormSectionCard>
      <FormSectionCard title="Most Borrowed Books" sx={{ minWidth: 0, boxShadow: 'none' }}>
        {popularBooks.length ? (
          <Box component="table" aria-label="Most borrowed books" sx={tableStyle}>
            <thead>
              <tr>
                <th>Title</th>
                <th>Issues</th>
                <th>Reserved</th>
              </tr>
            </thead>
            <tbody>
              {popularBooks.map((book: Book) => (
                <tr key={book.bookId || book.title}>
                  <th scope="row">
                    {books && !principal ? (
                      <Link
                        component={RouterLink}
                        prefetch={false}
                        color="inherit"
                        underline="always"
                        href={`${libraryPaths.allBooks}?search=${encodeURIComponent(book.title)}`}
                      >
                        {book.title}
                      </Link>
                    ) : (
                      book.title
                    )}
                    {book.author && (
                      <Typography component="div" variant="caption" color="text.secondary">
                        {book.author}
                      </Typography>
                    )}
                  </th>
                  <td>{metric(book.issueCount)}</td>
                  <td>{metric(book.reservationCount)}</td>
                </tr>
              ))}
            </tbody>
          </Box>
        ) : (
          <Typography variant="body2">No borrowing data available.</Typography>
        )}
      </FormSectionCard>
    </Box>
  );
}
