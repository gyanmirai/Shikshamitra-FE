import { api } from 'src/redux/service';
import { describe, expect, it } from 'vitest';

import './admission-applications-api';
import './admission-document-verification-api';
import './admission-form-stage-api';
import './admission-inquiries-api';
import './admission-intake-profiles-api';
import './admission-payment-api';
import './admission-review-api';
import '../onboarding/student-onboarding-api';

const retiredEndpoints = [
  'createAdmissionIntakeProfile',
  'updateAdmissionIntakeProfile',
  'createAdmissionIntakeSetup',
  'updateAdmissionIntakeSetup',
  'archiveAdmissionIntakeSetup',
  'restoreAdmissionIntakeSetup',
  'assignAdmissionApplicationCounsellor',
  'recordAdmissionDocumentOriginal',
  'waiveAdmissionDocument',
  'getApplicationEligibility',
  'evaluateAdmissionEligibility',
  'requestEligibilityException',
  'reviewEligibilityException',
  'getEligibilityHistory',
  'verifyAdmissionFormSection',
  'getAdmissionOfferStage',
  'extendAdmissionOffer',
  'issueAdmissionStageOffer',
  'reissueAdmissionOffer',
  'respondAdmissionOffer',
  'withdrawAdmissionOffer',
  'recordAdmissionPayment',
  'waiveAdmissionPayment',
  'reverseAdmissionPayment',
  'reviewAdmissionPayment',
  'getApplicationReview',
  'assignAdmissionReview',
  'saveAdmissionReviewDraft',
  'getAdmissionReviewHistory',
  'requestAdmissionReviewCorrection',
  'submitAdmissionReview',
  'assignAdmissionInquiryCounsellor',
  'bulkAssignAdmissionInquiryCounsellor',
  'overrideStudentOnboardingDocuments',
  'recordStudentOnboardingWorkflowOriginal',
  'assignStudentOnboardingOwner',
];

describe('retired Student API clients', () => {
  it('does not register any retired operation in the running RTK Query API', () => {
    expect(retiredEndpoints).toHaveLength(36);
    retiredEndpoints.forEach((endpoint) => {
      expect(api.endpoints).not.toHaveProperty(endpoint);
    });
  });

  it.each([
    'getAdmissionIntakeProfiles',
    'getAdmissionIntakeSetups',
    'getAdmissionPublicInquiryLinks',
    'createAdmissionPublicInquiryLink',
    'getAdmissionInquiries',
    'createAdmissionInquiryCommunication',
    'getApplicationDocuments',
    'uploadAdmissionDocument',
    'reviewAdmissionDocument',
    'recordAdmissionDocumentPhysicalReceipt',
    'getAdmissionFormStage',
    'requestAdmissionFormCorrection',
    'getAdmissionPaymentStage',
    'getAdmissionReviewQueue',
    'getStudentOnboardingDocuments',
    'getStudentOnboardingWorkflowDocuments',
    'uploadStudentOnboardingWorkflowDocument',
    'reviewStudentOnboardingWorkflowDocument',
    'recordStudentOnboardingWorkflowPhysicalReceipt',
    'checkStudentOnboardingPhysicalOriginal',
    'activateStudentOnboarding',
    'cancelStudentOnboarding',
  ])('keeps the supported API %s registered', (endpoint) => {
    expect(api.endpoints).toHaveProperty(endpoint);
  });
});
