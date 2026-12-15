import { useState } from 'react';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import {
  useLazyDownloadSeatingPrintPdfQuery,
  useLazyDownloadSeatingPrintExcelQuery,
} from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/seat-allocationApi';

type Props = {
  examId: string;
  seatingPlanId?: string;
  fileName: string;
  disabled?: boolean;
};

export default function SeatingExportActions({ examId, seatingPlanId, fileName, disabled }: Props) {
  const [downloadPdf] = useLazyDownloadSeatingPrintPdfQuery();
  const [downloadExcel] = useLazyDownloadSeatingPrintExcelQuery();
  const [pending, setPending] = useState<'pdf' | 'xlsx' | null>(null);

  const download = async (format: 'pdf' | 'xlsx') => {
    setPending(format);
    try {
      const request = format === 'pdf' ? downloadPdf : downloadExcel;
      const blob = await request({ examId, seatingPlanId }).unwrap();
      const url = URL.createObjectURL(blob as Blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${fileName}.${format}`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      shikshaMitraToast.error({ message: 'Could not download the seating list. Try again.' });
    } finally {
      setPending(null);
    }
  };

  return (
    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
      <Button
        size="small"
        variant="outlined"
        color="inherit"
        loading={pending === 'pdf'}
        disabled={disabled || pending !== null}
        startIcon={<Iconify icon="mdi:file-pdf-box" />}
        onClick={() => download('pdf')}
      >
        Download master list (PDF)
      </Button>
      <Button
        size="small"
        variant="outlined"
        color="inherit"
        loading={pending === 'xlsx'}
        disabled={disabled || pending !== null}
        startIcon={<Iconify icon="mdi:microsoft-excel" />}
        onClick={() => download('xlsx')}
      >
        Download master list (Excel)
      </Button>
    </Stack>
  );
}
