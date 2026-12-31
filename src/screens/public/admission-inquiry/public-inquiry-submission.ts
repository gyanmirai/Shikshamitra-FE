import { parseApiProblemDetail, isGenericApiProblemMessage } from 'src/utils/api-problem-details';

export type PublicInquiryReceipt = { inquiryNumber?: string };

const duplicateMessage =
  'An inquiry for this student already exists for this admission period. Please contact the school if you need to update it.';

export async function readPublicInquirySubmission(
  response: Response,
  fallback: string
): Promise<PublicInquiryReceipt> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    // Older deployments return an empty 202 response for a successful submission.
  }

  if (!response.ok) {
    const { detail, errorCode } = parseApiProblemDetail(body);
    const duplicate =
      errorCode === 'Admissions.PublicInquiry.DuplicateStudent' ||
      errorCode === 'Admissions.InquiryDuplicateStudent';
    if (duplicate) throw new Error(duplicateMessage);
    if (
      errorCode === 'Admissions.PublicInquiry.CaptchaRequired' ||
      errorCode === 'Admissions.PublicInquiry.CaptchaInvalid'
    ) {
      throw new Error('Complete the security check again and retry.');
    }
    if (errorCode === 'Admissions.PublicInquiry.CaptchaUnavailable') {
      throw new Error('Security verification is temporarily unavailable. Please try again later.');
    }
    throw new Error(isGenericApiProblemMessage(detail) ? fallback : detail);
  }

  if (
    body &&
    typeof body === 'object' &&
    'inquiryNumber' in body &&
    typeof body.inquiryNumber === 'string'
  ) {
    const inquiryNumber = body.inquiryNumber.trim();
    if (inquiryNumber) return { inquiryNumber };
  }
  return {};
}
