import { useRef, useState } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useDownloadAdmissionDocumentMutation } from 'src/redux/student/admissions/admission-document-download-api';

export function useDocumentDownload() {
  const [download] = useDownloadAdmissionDocumentMutation();
  const [downloading, setDownloading] = useState(false);
  const pending = useRef(false);

  const run = async (request: Parameters<typeof download>[0]) => {
    if (pending.current) return false;
    pending.current = true;
    setDownloading(true);
    try {
      await download(request).unwrap();
    } catch (failure) {
      const { detail } = parseApiProblemDetail(failure);
      shikshaMitraToast.error({
        message:
          detail === 'Something went wrong'
            ? 'Unable to download the document. Please try again.'
            : detail,
      });
    } finally {
      pending.current = false;
      setDownloading(false);
    }
    return true;
  };

  return { downloading, run };
}
