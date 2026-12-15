'use client';

import { useEffect } from 'react';
import { studentPaths } from 'src/constants/student-menu';
import { useParams, useRouter, useSearchParams } from 'next/navigation';

import { getApplicationWorkspaceUrl } from '../application-detail/application-return-url';
import { ApplicationWorkspaceSkeleton } from '../application-detail/application-workspace-skeleton';

/** Retain legacy deep links while opening Pipeline-origin cases over their original worklist. */
export function AdmissionPipelineWorkspaceRoute() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const destination = getApplicationWorkspaceUrl(
    id, params.get('returnTo') || studentPaths.enrollment.pipeline
  );
  useEffect(() => {
    router.replace(destination, { scroll: false });
  }, [destination, router]);
  return <ApplicationWorkspaceSkeleton />;
}
