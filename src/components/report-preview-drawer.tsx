import type { ReactNode } from 'react';
import type { TablePaginationProps } from '@mui/material/TablePagination';

import { useId, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import {
  Box,
  Chip,
  Stack,
  Drawer,
  Tooltip,
  Divider,
  IconButton,
  Typography,
  LinearProgress,
  TablePagination,
} from '@mui/material';

type ReportPreviewDrawerProps = {
  open: boolean;
  title: string;
  scopeText?: string;
  totalCount: number;
  isLoading?: boolean;
  closeDisabled?: boolean;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
};

export function ReportPreviewDrawer({
  open,
  title,
  scopeText,
  totalCount,
  isLoading,
  closeDisabled,
  onClose,
  children,
  footer,
}: ReportPreviewDrawerProps) {
  const titleId = useId();
  const [scopeOpen, setScopeOpen] = useState(false);
  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={closeDisabled ? undefined : onClose}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': titleId,
          sx: {
            width: { xs: '100vw', sm: '80vw', md: '70vw', lg: '60vw' },
            minWidth: 0,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          },
        },
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        gap={1}
        sx={(theme) => ({
          px: { xs: 2, sm: 3 },
          py: 2,
          background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 100%)`,
          color: theme.palette.primary.contrastText,
          flexShrink: 0,
        })}
      >
        <Iconify icon="mdi:file-chart-outline" width={22} sx={{ flexShrink: 0 }} />
        <Typography
          id={titleId}
          component="h2"
          variant="h6"
          sx={{ flex: 1, minWidth: 0, lineHeight: 1.2, overflowWrap: 'anywhere' }}
        >
          {title}
        </Typography>
        {scopeText && (
          <Tooltip
            title={scopeText}
            describeChild
            open={scopeOpen}
            onOpen={() => setScopeOpen(true)}
            onClose={() => setScopeOpen(false)}
          >
            <IconButton
              size="small"
              aria-label="Report scope"
              onClick={() => setScopeOpen(true)}
              sx={{ color: 'inherit', flexShrink: 0 }}
            >
              <Iconify icon={GlobalIcons.info} width={18} />
            </IconButton>
          </Tooltip>
        )}
        {!isLoading && totalCount > 0 && (
          <Chip
            label={`${totalCount.toLocaleString()} ${totalCount === 1 ? 'record' : 'records'}`}
            size="small"
            sx={{ fontWeight: 600, flexShrink: 0 }}
          />
        )}
        <Tooltip title="Close preview">
          <span>
            <IconButton
              size="small"
              aria-label="Close report preview"
              disabled={closeDisabled}
              onClick={onClose}
              sx={{ color: 'inherit' }}
            >
              <Iconify icon="mdi:close" width={20} />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>

      {isLoading && (
        <LinearProgress aria-label="Loading report preview" sx={{ height: 3, flexShrink: 0 }} />
      )}
      {children}
      {footer && (
        <>
          <Divider />
          <Box sx={{ px: { xs: 2, sm: 3 }, py: 2, flexShrink: 0 }}>{footer}</Box>
        </>
      )}
    </Drawer>
  );
}

export const reportPreviewPageSizes = [10, 25, 50];

export function ReportPreviewPagination({
  count,
  page,
  rowsPerPage,
  onPageChange,
  onRowsPerPageChange,
  disabled,
}: Pick<
  TablePaginationProps,
  'count' | 'page' | 'rowsPerPage' | 'onPageChange' | 'onRowsPerPageChange' | 'disabled'
>) {
  return (
    <Box sx={{ borderTop: 1, borderColor: 'divider', px: 1, flexShrink: 0 }}>
      <TablePagination
        component="div"
        count={count}
        page={page}
        rowsPerPage={rowsPerPage}
        onPageChange={onPageChange}
        onRowsPerPageChange={onRowsPerPageChange}
        disabled={disabled}
        rowsPerPageOptions={reportPreviewPageSizes}
        labelRowsPerPage="Rows:"
        sx={{ '.MuiTablePagination-toolbar': { minHeight: 48 } }}
      />
    </Box>
  );
}
