import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';

type ReviewCardActionsProps = {
  status: string;
  canReview: boolean;
  canReviewSubmissions: boolean;
  isSelfSubmission: boolean;
  isApproving: boolean;
  isRequesting: boolean;
  isRejecting: boolean;
  onApprove?: () => void;
  onRequestChanges?: () => void;
  onReject?: () => void;
  onViewDetails?: () => void;
};

export const ReviewCardActions = ({
  status,
  canReview,
  canReviewSubmissions,
  isSelfSubmission,
  isApproving,
  isRequesting,
  isRejecting,
  onApprove,
  onRequestChanges,
  onReject,
  onViewDetails,
}: ReviewCardActionsProps) => {
  const isPending = status === 'pending';
  const isReviewActionLoading = isApproving || isRequesting || isRejecting;

  return (
    <Box sx={{ px: 2, py: 1, borderTop: 1, borderColor: 'divider', bgcolor: 'action.selected' }}>
      <Stack direction="row" spacing={1} justifyContent="flex-end" useFlexGap flexWrap="wrap">
        {isPending && canReviewSubmissions && isSelfSubmission && (
          <Chip label="Your submission" size="small" variant="outlined" />
        )}

        {onViewDetails && (
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.eye} width={16} />}
            onClick={onViewDetails}
          >
            View details
          </Button>
        )}

        {isPending && canReview && (
          <>
            <Button
              size="small"
              variant="outlined"
              color="error"
              loading={isRejecting}
              disabled={isReviewActionLoading && !isRejecting}
              startIcon={<Iconify icon={GlobalIcons.rejectDecision} width={16} />}
              onClick={onReject}
            >
              Reject
            </Button>
            <Button
              size="small"
              variant="outlined"
              color="warning"
              loading={isRequesting}
              disabled={isReviewActionLoading && !isRequesting}
              startIcon={<Iconify icon={GlobalIcons.edit} width={16} />}
              onClick={onRequestChanges}
            >
              Request changes
            </Button>
            <Button
              size="small"
              variant="contained"
              loading={isApproving}
              disabled={isReviewActionLoading && !isApproving}
              startIcon={<Iconify icon={GlobalIcons.approveDecision} width={16} />}
              onClick={onApprove}
            >
              Approve
            </Button>
          </>
        )}
      </Stack>
    </Box>
  );
};
