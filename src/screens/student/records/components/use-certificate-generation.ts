import type {
  CertificateResponse,
  CertificateBranding,
  CertificateIssueInput,
  CertificatePreviewInput,
} from 'src/redux/student/records/student-record-documents-api';

import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import {
  downloadRecordPdf,
  useIssueRecordCertificateMutation,
  useDownloadRecordDocumentMutation,
  usePreviewRecordCertificateMutation,
} from 'src/redux/student/records/student-record-documents-api';

import {
  certificateErrorCode,
  certificatePreviewStale,
  certificateFailureMessage,
  certificateTemplateUnavailable,
} from './certificate-flow';

export function useCertificateGeneration(
  requests: CertificatePreviewInput[],
  focusedId: string,
  enabled: boolean,
  { pausePreview = false }: { pausePreview?: boolean } = {}
) {
  const [previewCertificate] = usePreviewRecordCertificateMutation();
  const [issueCertificate] = useIssueRecordCertificateMutation();
  const [downloadPdf] = useDownloadRecordDocumentMutation();
  const request = requests.find((item) => item.studentId === focusedId);
  const previewKey =
    enabled && !pausePreview && request && (request.certificateType !== 3 || request.transitionId)
      ? JSON.stringify(request)
      : '';
  const [previewState, setPreviewState] = useState<{
    key: string;
    value?: CertificateResponse;
    failed?: string;
  }>({ key: '' });
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const brandingCache = useRef(
    new Map<string, { assets: string; branding?: CertificateBranding | null }>()
  );
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [failure, setFailure] = useState('');
  const [downloadFailed, setDownloadFailed] = useState(false);
  const [complete, setComplete] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const attemptedRef = useRef(false);
  const issued = useRef(new Map<string, CertificateResponse>());
  const downloaded = useRef(new Set<string>());
  const unconfirmed = useRef<CertificateIssueInput | null>(null);
  const keys = useRef<Record<string, string>>({});
  const busyRef = useRef(false);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  useEffect(() => {
    enabledRef.current = enabled;
    return () => {
      enabledRef.current = false;
    };
  }, [enabled]);

  useEffect(() => {
    if (!previewKey || complete) return undefined;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const input = JSON.parse(previewKey) as CertificatePreviewInput;
        if (input.templateRevisionId) {
          const value = await previewCertificate({ ...input, includePdfPreview: true }).unwrap();
          if (!value.previewPdfBase64 || !value.previewFingerprint)
            throw new Error('Missing certificate PDF preview');
          if (!cancelled) setPreviewState({ key: previewKey, value });
          return;
        }
        if (input.omitSchoolBranding) {
          const value = await previewCertificate({ ...input, includeBranding: false }).unwrap();
          if (!cancelled) {
            setPreviewState({ key: previewKey, value: { ...value, branding: undefined } });
          }
          return;
        }
        const context = JSON.stringify([
          input.studentId,
          input.certificateType,
          input.expectedAcademicYearId,
        ]);
        const cached = brandingCache.current.get(context);
        let value = await previewCertificate({ ...input, includeBranding: !cached }).unwrap();
        if (cancelled) return;
        const assetsOf = (item: CertificateResponse) =>
          JSON.stringify([
            item.template.schoolIdentity?.logoAssetId,
            item.template.schoolIdentity?.bannerAssetId,
          ]);
        if (cached && cached.assets !== assetsOf(value)) {
          value = await previewCertificate({ ...input, includeBranding: true }).unwrap();
          if (cancelled) return;
        } else if (cached) value = { ...value, branding: cached.branding };
        brandingCache.current.set(context, { assets: assetsOf(value), branding: value.branding });
        if (brandingCache.current.size > 4) {
          const oldest = brandingCache.current.keys().next().value;
          if (oldest) brandingCache.current.delete(oldest);
        }
        if (!cancelled) setPreviewState({ key: previewKey, value });
      } catch (error) {
        if (!cancelled)
          setPreviewState({
            key: previewKey,
            failed: certificateFailureMessage(
              error,
              'Certificate preview could not be loaded. Retry or review the certificate details and student eligibility.'
            ),
          });
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [previewKey, previewCertificate, complete, previewAttempt]);

  const refreshPreview = () => {
    setPreviewState({ key: '' });
    setPreviewAttempt((value) => value + 1);
  };
  const retryPreview = () => {
    if (enabledRef.current && !busyRef.current) refreshPreview();
  };

  const generate = async () => {
    if (busyRef.current || !enabledRef.current || !requests.length || complete) return false;
    busyRef.current = true;
    setBusy(true);
    setFailure('');
    const fingerprint = JSON.stringify(requests);
    const key = keys.current[fingerprint] ?? crypto.randomUUID();
    keys.current[fingerprint] = key;
    const issue = async (input: CertificateIssueInput) => {
      if (!enabledRef.current) throw new Error('Document context changed');
      setProgress(`Generating ${issued.current.size + 1} of ${requests.length} certificates…`);
      attemptedRef.current = true;
      setAttempted(true);
      unconfirmed.current = input;
      const certificate = await issueCertificate(input).unwrap();
      issued.current.set(input.studentId, certificate);
      unconfirmed.current = null;
    };
    try {
      // Recover a possibly committed request before validating any unsubmitted students.
      if (unconfirmed.current) await issue(unconfirmed.current);
      // Validate every unissued student before the first write. The server still rechecks issuance.
      const remaining = requests.filter((item) => !issued.current.has(item.studentId));
      const validated: CertificateIssueInput[] = [];
      await remaining.reduce(async (previous, input, index) => {
        await previous;
        if (!enabledRef.current) throw new Error('Document context changed');
        setProgress(`Checking ${index + 1} of ${remaining.length} certificates…`);
        const { previewFingerprint } = await previewCertificate(input).unwrap();
        if (input.templateRevisionId) {
          const displayed =
            input.studentId === focusedId && currentPreview?.value?.previewFingerprint;
          if (!previewFingerprint || (displayed && displayed !== previewFingerprint)) {
            throw Object.assign(new Error('Certificate preview changed'), {
              data: { error: { code: certificatePreviewStale } },
            });
          }
        }
        validated.push({
          ...input,
          idempotencyKey: `${key}-${input.studentId}`,
          ...(previewFingerprint ? { expectedPreviewFingerprint: previewFingerprint } : {}),
        });
      }, Promise.resolve());
      await validated.reduce(async (previous, input) => {
        await previous;
        await issue(input);
      }, Promise.resolve());
      const pendingDownloads = [...issued.current.entries()].filter(
        ([id]) => !downloaded.current.has(id)
      );
      let failedDownloads = 0;
      await pendingDownloads.reduce(async (previous, [studentId, certificate], index) => {
        await previous;
        if (!enabledRef.current) return;
        setProgress(`Downloading ${index + 1} of ${pendingDownloads.length} PDFs…`);
        try {
          if (!certificate.certificateId) throw new Error('Missing issued certificate ID');
          const blob = await downloadPdf({
            kind: 'certificates',
            id: certificate.certificateId,
          }).unwrap();
          if (!enabledRef.current) return;
          downloadRecordPdf(blob, `${certificate.certificateNo}.pdf`);
          downloaded.current.add(studentId);
        } catch {
          failedDownloads += 1;
        }
      }, Promise.resolve());
      if (!enabledRef.current) return false;
      if (failedDownloads) {
        setDownloadFailed(true);
        setFailure(
          failedDownloads === 1
            ? 'The certificate was issued, but its PDF could not be downloaded. Select Retry download to try again.'
            : `${failedDownloads} certificates were issued, but their PDFs could not be downloaded. Select Retry download to try again.`
        );
        return false;
      }
      setComplete(true);
      shikshaMitraToast.success({
        message: `${issued.current.size} certificate${issued.current.size === 1 ? '' : 's'} generated.`,
      });
      return true;
    } catch (error) {
      const code = certificateErrorCode(error);
      if (code === certificatePreviewStale || code === certificateTemplateUnavailable) {
        unconfirmed.current = null;
        if (!issued.current.size) {
          attemptedRef.current = false;
          setAttempted(false);
        }
        refreshPreview();
      }
      const fallback = issued.current.size
        ? `${issued.current.size} of ${requests.length} certificates generated. Retry the remaining certificates without duplicating issued records.`
        : attemptedRef.current
          ? 'Generation could not be confirmed. Retry this request to recover saved certificates without creating duplicates.'
          : 'No certificates were generated. Review the certificate details and student eligibility, then try again.';
      const detail = certificateFailureMessage(error, fallback);
      setFailure(
        issued.current.size && detail !== fallback
          ? `${issued.current.size} of ${requests.length} certificates generated. ${detail}`
          : detail
      );
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
      setProgress('');
    }
  };
  const currentPreview = previewState.key === previewKey ? previewState : undefined;
  return {
    preview: currentPreview?.value,
    previewFailed: !!currentPreview?.failed,
    previewFailure: currentPreview?.failed,
    retryPreview,
    previewLoading: !!previewKey && !currentPreview,
    busy,
    progress,
    failure,
    downloadFailed,
    complete,
    attempted,
    generate,
  };
}
