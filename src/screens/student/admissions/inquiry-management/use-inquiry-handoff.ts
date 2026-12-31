import type { RootState } from 'src/redux/store';
import type { AdmissionInquiry } from 'src/redux/student/admissions/admission-inquiries-api';

import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { studentPaths } from 'src/constants/student-menu';
import { hasGrantedPermission } from 'src/utils/permissions';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { studentAcademicFilterParams } from 'src/utils/student-academic-filter-query';
import { useStartAdmissionApplicationMutation } from 'src/redux/student/admissions/admission-applications-api';

import { getAdmissionFormAccess } from '../form-access';
import { readInquiryHandoffIssue } from './inquiry-handoff-issue';
import { admissionPipelineApplicationUrl } from '../pipeline/admission-pipeline-state';
import { ADMISSION_APPLICATION_PERMISSIONS } from '../admission-application-permissions';
import { getApplicationWorkspaceUrl } from '../application-detail/application-return-url';

import type { InquiryHandoffIssue } from './inquiry-handoff-issue';

export function inquiryHandoffBlocker(inquiry: AdmissionInquiry): string | undefined {
  if (inquiry.isTransferred || inquiry.applicationId)
    return 'This inquiry has already moved to Pipeline.';
  if (inquiry.status !== 2) return 'Mark the inquiry Interested before starting an application.';
  if (!inquiry.admissionOfferingId)
    return 'Resolve this older inquiry’s admission offering before proceeding.';
  if (!inquiry.applicantId)
    return 'This inquiry has no linked applicant. Contact the admission administrator.';
  if (inquiry.isDuplicate)
    return 'This inquiry is linked as a duplicate. Continue the original inquiry.';
  return undefined;
}

export function useInquiryHandoff(scope?: { boardId: string; mediumId: string }) {
  const router = useRouter();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canMove = hasGrantedPermission(permissions, ADMISSION_APPLICATION_PERMISSIONS.manage);
  const formAccess = getAdmissionFormAccess(permissions);
  const [issue, setIssue] = useState<InquiryHandoffIssue | null>(null);
  const [start, state] = useStartAdmissionApplicationMutation();
  const movingRef = useRef(false);
  const [movingInquiryId, setMovingInquiryId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [navigating, startNavigation] = useTransition();
  const move = async (inquiry: AdmissionInquiry) => {
    if (
      !canMove ||
      movingRef.current ||
      navigating ||
      state.isLoading ||
      inquiryHandoffBlocker(inquiry)
    )
      return false;
    movingRef.current = true;
    setIssue(null);
    setMovingInquiryId(inquiry.id);
    setStarting(true);
    try {
      const application = await start({
        applicantId: inquiry.applicantId!,
        offeringId: inquiry.admissionOfferingId!,
        inquiryId: inquiry.id,
      }).unwrap();
      shikshaMitraToast.success({
        message: application.hasReachedDecision
          ? 'Inquiry moved to Applications. Continue the admission decision.'
          : 'Inquiry moved to Pipeline. Continue the application.',
      });
      const academicParams = studentAcademicFilterParams({
        board: inquiry.boardId || scope?.boardId || undefined,
        medium: inquiry.mediumId || scope?.mediumId || undefined,
        class: inquiry.standardId,
      });
      startNavigation(() =>
        router.push(
          application.hasReachedDecision
            ? getApplicationWorkspaceUrl(application.id, studentPaths.enrollment.pipeline, true)
            : admissionPipelineApplicationUrl(application.id, academicParams)
        )
      );
      return true;
    } catch (error) {
      const recoveryIssue = readInquiryHandoffIssue(error, inquiry);
      if (recoveryIssue) {
        setIssue(recoveryIssue);
        return false;
      }
      shikshaMitraToast.error({
        message:
          parseApiProblemDetail(error).detail ||
          'Unable to start the application. Refresh and try again.',
      });
      return false;
    } finally {
      movingRef.current = false;
      setStarting(false);
    }
  };
  return {
    canMove,
    moving: starting || state.isLoading || navigating,
    movingInquiryId,
    move,
    issue,
    formAccess,
    dismissIssue: () => setIssue(null),
  };
}
