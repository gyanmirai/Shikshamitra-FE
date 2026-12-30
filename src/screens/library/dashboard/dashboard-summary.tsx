import type { RootState } from 'src/redux/store';
import type { GrantedPermission } from 'src/utils/permissions';
import type { LibraryDashboardOverview } from 'src/redux/library/library-adapters';

import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { hasGrantedPermission } from 'src/utils/permissions';
import { Box, Card, Stack, Button, Typography } from '@mui/material';
import { libraryPaths, libraryPermissions } from 'src/constants/library-menus';

import {
  rate,
  metric,
  overdueValue,
  movementValue,
  completeOverdue,
} from './dashboard-date-values';

const actions = [
  ['Issue & Return', libraryPaths.issueReturn, libraryPermissions.issueReturn],
  ['All Books', libraryPaths.allBooks, libraryPermissions.allBooks],
  ['Charges', libraryPaths.charges, libraryPermissions.charges],
] as const;

export function DashboardActions() {
  const permissions = useSelector((s: RootState) => s.auth.permissions);
  const allowed = actions.filter(([, , view]) => hasGrantedPermission(permissions, view));
  if (!allowed.length) return null;
  return (
    <Stack
      component="nav"
      aria-label="Library actions"
      direction="row"
      spacing={0.75}
      useFlexGap
      flexWrap="wrap"
    >
      {allowed.map(([name, href]) => (
        <Button
          key={name}
          component={RouterLink}
          href={href}
          prefetch={false}
          size="small"
          variant="outlined"
          color="inherit"
        >
          {name}
        </Button>
      ))}
    </Stack>
  );
}

export function DashboardMetrics({
  overview,
  principal = false,
  permissions,
}: {
  overview: LibraryDashboardOverview;
  principal?: boolean;
  permissions?: GrantedPermission[];
}) {
  const { stockTotals: stock, circulation, utilization, financePosition } = overview;
  const books =
    !principal && hasGrantedPermission(permissions, libraryPermissions.allBooks)
      ? libraryPaths.allBooks
      : undefined;
  const loans =
    !principal && hasGrantedPermission(permissions, libraryPermissions.issueReturn)
      ? libraryPaths.issueReturn
      : undefined;
  const charges = hasGrantedPermission(permissions, libraryPermissions.charges)
    ? libraryPaths.charges
    : undefined;
  const metrics = [
    { label: 'Total Books', value: metric(stock.totalBooks), href: books },
    { label: 'Total Copies', value: metric(stock.totalCopies), href: books },
    principal
      ? { label: 'Active Issues', value: metric(circulation.activeIssues) }
      : { label: 'Available Copies', value: metric(stock.availableCopies), href: books },
    {
      label: principal ? 'Weekly Circulation' : 'Circulation Today',
      value: movementValue(overview, principal ? 'week' : 'today'),
      href: loans,
    },
    principal
      ? {
          label: 'Overdue Rate',
          value: completeOverdue(circulation) ? rate(utilization.overdueRate) : 'Not classified',
        }
      : {
          label: 'Overdue Books',
          value: overdueValue(circulation.overdueIssues, circulation),
          href: loans,
        },
    principal
      ? {
          label: 'Verified Finance Sources',
          value: financePosition ? metric(financePosition.verifiedCount) : 'Unavailable',
        }
      : {
          label: 'Needs Finance Review',
          value: financePosition ? metric(financePosition.needsReviewCount) : 'Unavailable',
          href: charges,
        },
  ];

  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1,
        gridTemplateColumns: {
          xs: 'repeat(2, minmax(0, 1fr))',
          sm: 'repeat(3, minmax(0, 1fr))',
          lg: 'repeat(6, minmax(0, 1fr))',
        },
      }}
    >
      {metrics.map(({ label, value, href }) => {
        const body = (
          <Stack
            role="group"
            aria-label={label}
            spacing={0.5}
            sx={{ p: 1.5, height: 1, justifyContent: 'space-between' }}
          >
            <Typography variant="body2" color="text.primary" fontWeight={600}>
              {label}
            </Typography>
            <Stack direction="row" alignItems="center" justifyContent="space-between">
              <Typography
                variant="h5"
                component="span"
                sx={{ fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}
              >
                {value}
              </Typography>
              {href && (
                <Iconify
                  icon={GlobalIcons.openInNew}
                  width={16}
                  aria-hidden
                  sx={{ color: 'text.secondary' }}
                />
              )}
            </Stack>
          </Stack>
        );
        return (
          <Card
            key={label}
            variant="outlined"
            sx={{
              boxShadow: 'none',
              ...(href && { borderBottomWidth: 3, borderBottomColor: 'primary.main' }),
            }}
          >
            {href ? (
              <Box
                component={RouterLink}
                href={href}
                prefetch={false}
                aria-label={
                  href === libraryPaths.charges ? 'Open Library charge register' : undefined
                }
                sx={{
                  display: 'block',
                  height: 1,
                  color: 'inherit',
                  textDecoration: 'none',
                  '&:hover': { bgcolor: 'action.hover' },
                  '&:focus-visible': {
                    outline: '2px solid',
                    outlineColor: 'primary.main',
                    outlineOffset: -3,
                  },
                }}
              >
                {body}
              </Box>
            ) : (
              body
            )}
          </Card>
        );
      })}
    </Box>
  );
}
