import type { RecordsReportJob } from 'src/redux/student/records/student-record-reports-api';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions/types';

import { GlobalIcons } from 'src/utils/icons';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

import { studentReportJobFormat } from '../utils/student-report-file';
import {
  studentReportTitle,
  scopedStudentReportDefinitions,
} from '../utils/compliance-report-model';

import type { useStudentReportHistory } from '../hooks/use-student-report-history';

export default function StudentReportHistoryActions({
  job,
  history,
  onOpenFilters,
}: {
  job: RecordsReportJob;
  history: ReturnType<typeof useStudentReportHistory>;
  onOpenFilters: (job: RecordsReportJob) => void;
}) {
  const allowed = history.actions(job);
  const title = studentReportTitle(job.reportType);
  const isPdf = studentReportJobFormat(job) === 'pdf';
  const isCatalogReport = Object.hasOwn(scopedStudentReportDefinitions, job.reportType);
  const canOpenPreview = allowed.view && isCatalogReport;
  const viewLabel = canOpenPreview ? 'View report' : 'View request scope';
  const actions: AdaptiveThreeDotsAction[] = [
    {
      id: canOpenPreview ? 'view' : 'scope',
      icon: GlobalIcons.eye,
      label: viewLabel,
      ariaLabel: `${viewLabel} for ${title}`,
      onClick: () => history.openJob(job, canOpenPreview ? 'preview' : 'scope'),
    },
  ];
  if (isPdf ? history.canOpenPdf(job) : allowed.download) {
    const label = isPdf ? 'Open PDF' : 'Download Excel';
    actions.push({
      id: 'download',
      icon: isPdf ? GlobalIcons.pdf : GlobalIcons.excel,
      label,
      ariaLabel: `${label} for ${title}`,
      disabled: !isPdf && history.busy,
      loading: !isPdf && history.isDownloading && history.downloadJobId === job.id,
      onClick: () => (isPdf ? history.openPdf(job) : history.downloadFile(job)),
    });
  }
  if (allowed.regenerate)
    actions.push({
      id: 'generate-again',
      icon: GlobalIcons.refresh,
      label: 'Generate again',
      ariaLabel: `Generate again for ${title}`,
      disabled: history.busy,
      onClick: () => {
        if (isCatalogReport) onOpenFilters(job);
        else history.openDecision('generate', job);
      },
    });
  if (allowed.cancel)
    actions.push({
      id: 'cancel',
      icon: GlobalIcons.cancel,
      label: 'Cancel generation',
      ariaLabel: `Cancel generation of ${title}`,
      disabled: history.busy,
      onClick: () => history.openDecision('cancel', job),
    });
  return (
    <AdaptiveThreeDotsActions
      actions={actions}
      moreLabel={`Actions for ${title}`}
      sx={{ justifyContent: 'flex-start' }}
    />
  );
}
