import type { ReportCardTemplate } from 'src/redux/academicAPI/ExaminationApi/examSetting/reportCardTemplateApi';

import { useState } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import {
  parseApiProblemDetail,
  isApiProblemCodeMessage,
  isGenericApiProblemMessage,
} from 'src/utils/api-problem-details';
import {
  useSaveReportCardTemplateMutation,
  useActivateReportCardTemplateMutation,
} from 'src/redux/academicAPI/ExaminationApi/examSetting/reportCardTemplateApi';

import { toDraftPayload, type DraftGroup } from './template-draft';

type Issue = { conflict: boolean; message: string };
export type FormStatus = {
  dirty: boolean;
  busy: boolean;
  canManage: boolean;
};

function mutationIssue(error: unknown, fallback: string): Issue {
  if (error && typeof error === 'object' && 'status' in error && error.status === 409) {
    return {
      conflict: true,
      message: 'This template changed in another session. Reload it before saving or publishing.',
    };
  }
  const { detail } = parseApiProblemDetail(error);
  const message =
    isGenericApiProblemMessage(detail) || isApiProblemCodeMessage(detail) ? fallback : detail;
  return { conflict: false, message };
}

export function useTemplateDraft(
  initialTemplate: ReportCardTemplate,
  reloadTemplate: () => Promise<ReportCardTemplate>
) {
  const [template, setTemplate] = useState(initialTemplate);
  const [issue, setIssue] = useState<Issue | null>(null);
  const [reloadError, setReloadError] = useState('');
  const [isReloading, setIsReloading] = useState(false);
  const [saveDraft, saving] = useSaveReportCardTemplateMutation();
  const [activateTemplate, activation] = useActivateReportCardTemplateMutation();

  const busy = saving.isLoading || activation.isLoading || isReloading;

  async function save(groups: DraftGroup[], showFeedback = true) {
    setIssue(null);
    try {
      const saved = await saveDraft({
        standardId: template.standardId,
        concurrencyStamp: template.concurrencyStamp,
        groups: toDraftPayload({ groups }),
      }).unwrap();
      setTemplate(saved);
      if (showFeedback) {
        shikshaMitraToast.success({ message: 'Report card template draft saved.' });
      }
      return saved;
    } catch (error) {
      setIssue(mutationIssue(error, 'Unable to save the draft. Try again.'));
      return null;
    }
  }

  async function reload() {
    setIsReloading(true);
    setReloadError('');
    try {
      const latest = await reloadTemplate();
      setTemplate(latest);
      setIssue(null);
      return true;
    } catch {
      setReloadError('Unable to reload the template. Try again.');
      return false;
    } finally {
      setIsReloading(false);
    }
  }

  async function activate(concurrencyStamp: string) {
    setIssue(null);
    try {
      const activated = await activateTemplate({
        standardId: template.standardId,
        concurrencyStamp,
      }).unwrap();
      setTemplate(activated);
      shikshaMitraToast.success({ message: 'Report card template published.' });
      return true;
    } catch (error) {
      setIssue(mutationIssue(error, 'Unable to publish the template. Try again.'));
      return false;
    }
  }

  return {
    template,
    issue,
    busy,
    save,
    saving: saving.isLoading,
    reload,
    reloadError,
    isReloading,
    activate,
    activating: activation.isLoading,
    clearIssue: () => {
      if (!issue?.conflict) setIssue(null);
    },
  };
}
