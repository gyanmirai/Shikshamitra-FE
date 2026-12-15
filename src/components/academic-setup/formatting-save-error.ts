import { parseApiProblemDetail, isGenericApiProblemMessage } from 'src/utils/api-problem-details';

export function formattingSaveError(error: unknown): string {
  if (error && typeof error === 'object' && 'status' in error) {
    if (error.status === 400 || error.status === 403 || error.status === 409) {
      const { detail } = parseApiProblemDetail(error);
      if (!isGenericApiProblemMessage(detail)) return detail;
    }
  }
  return 'Could not save formatting settings. Your changes are kept. Please try again.';
}
