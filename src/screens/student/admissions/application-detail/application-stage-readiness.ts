import { useEffect } from 'react';

export type ApplicationStageReadiness = {
  stageId: string;
  canComplete: boolean;
  busy: boolean;
  dirty?: boolean;
  documentsDeferred?: boolean;
  concurrencyStamp?: string;
};

export type ApplicationStageReadinessHandler = (state: ApplicationStageReadiness) => void;

export function useApplicationStageReadiness(
  onChange: ApplicationStageReadinessHandler | undefined,
  { stageId, canComplete, busy, concurrencyStamp, dirty, documentsDeferred }: ApplicationStageReadiness
) {
  useEffect(() => {
    onChange?.({
      stageId,
      canComplete,
      busy,
      concurrencyStamp,
      ...(dirty ? { dirty: true } : {}),
      ...(documentsDeferred ? { documentsDeferred: true } : {}),
    });
  }, [onChange, stageId, canComplete, busy, concurrencyStamp, dirty, documentsDeferred]);
}
