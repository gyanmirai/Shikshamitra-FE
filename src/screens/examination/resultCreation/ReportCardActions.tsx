import type { ReportCardPilotResponse } from 'src/redux/academicAPI/ExaminationApi/ResultApi/reportCardPilotApi';

import { useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { Button, DialogActions } from '@mui/material';
import { ConfirmDialog } from 'src/components/confirm-dialog';

type Props = {
  card?: ReportCardPilotResponse['card'];
  canEditRemarks: boolean;
  canPublish: boolean;
  canPrint: boolean;
  canRefresh: boolean;
  isRefreshing: boolean;
  isPublishing: boolean;
  onClose: () => void;
  onPrint: () => void;
  onPublish: () => Promise<void>;
};

export function ReportCardActions({
  card,
  canEditRemarks,
  canPublish,
  canPrint,
  canRefresh,
  isRefreshing,
  isPublishing,
  onClose,
  onPrint,
  onPublish,
}: Props) {
  const [confirmPublish, setConfirmPublish] = useState(false);

  const confirmPublication = async () => {
    if (!canPublish) return;
    await onPublish();
    setConfirmPublish(false);
  };

  return (
    <>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1, '& > :not(:first-of-type)': { ml: 0 } }}>
        <Button
          type="button"
          size="small"
          variant="outlined"
          startIcon={<Iconify icon="basil:cross-solid" />}
          disabled={isPublishing}
          onClick={onClose}
        >
          Close
        </Button>
        {card && (
          <Button
            type="button"
            size="small"
            variant={canEditRemarks ? 'outlined' : 'contained'}
            startIcon={<Iconify icon="mdi:printer" />}
            disabled={!canPrint}
            onClick={onPrint}
          >
            Print report card
          </Button>
        )}
        {canEditRemarks && (
          <>
            <Button
              type="submit"
              size="small"
              variant="outlined"
              startIcon={<Iconify icon="mdi:refresh" />}
              loading={isRefreshing}
              disabled={!canRefresh}
            >
              Refresh preview
            </Button>
            <Button
              type="button"
              size="small"
              variant="contained"
              startIcon={<Iconify icon="mdi:publish" />}
              disabled={!canPublish}
              onClick={() => setConfirmPublish(true)}
            >
              Publish report card
            </Button>
          </>
        )}
      </DialogActions>
      {confirmPublish && card && (
        <ConfirmDialog
          open
          compactBody
          icon="warning"
          title="Publish Report Card?"
          content={`Publish ${card.studentName}’s report card for ${card.termName}? This saves the current marks and remarks as read-only.`}
          onClose={() => setConfirmPublish(false)}
          action={
            <Button
              size="small"
              variant="contained"
              startIcon={<Iconify icon="mdi:publish" />}
              loading={isPublishing}
              disabled={!canPublish}
              onClick={confirmPublication}
            >
              Publish report card
            </Button>
          }
        />
      )}
    </>
  );
}
