import { useMemo } from 'react';
import Alert from '@mui/material/Alert';
import { convertBase64Format } from 'src/utils/base64Formate';
import PdfPreview from 'src/components/preview-document/pdf-preview';

export default function CertificatePdfPreview({
  pdfBase64,
  title,
  showPageText,
}: {
  pdfBase64: string;
  title: string;
  showPageText?: boolean;
}) {
  const url = useMemo(() => convertBase64Format(pdfBase64), [pdfBase64]);

  if (!url.startsWith('data:application/pdf;')) {
    return <Alert severity="error">The certificate preview could not be displayed.</Alert>;
  }

  return (
    <PdfPreview url={url} title={title} showPageText={showPageText} hideControlsForSinglePage />
  );
}
