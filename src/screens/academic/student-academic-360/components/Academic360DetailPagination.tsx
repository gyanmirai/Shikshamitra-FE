import Skeleton from '@mui/material/Skeleton';
import TablePagination from '@mui/material/TablePagination';
import { skeletonReducedMotionSx } from 'src/theme/styles/skeleton';

type Props = {
  count: number;
  page: number;
  pageSize: number;
  onChange: (page: number) => void;
  isLoading?: boolean;
  isError?: boolean;
};

export function Academic360DetailPagination({
  count, page, pageSize, onChange, isLoading = false, isError = false,
}: Props) {
  const unavailable = isLoading || isError;

  return (
    <TablePagination
      component="div"
      count={unavailable ? -1 : count}
      page={page}
      rowsPerPage={pageSize}
      rowsPerPageOptions={[pageSize]}
      onPageChange={(_event, nextPage) => onChange(nextPage)}
      disabled={unavailable}
      labelDisplayedRows={unavailable
        ? () => isLoading && <Skeleton aria-hidden width={48} />
        : undefined}
      sx={{
        flexShrink: 0,
        borderTop: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        ...skeletonReducedMotionSx,
      }}
    />
  );
}
