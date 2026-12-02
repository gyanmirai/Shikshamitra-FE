'use client';

import { useSearchParams } from 'next/navigation';

const reviewParam = 'awaitingMyReview';

export function reviewWorklistHref(path: string) {
  return `${path}?${reviewParam}=true`;
}

export function useFinanceReviewFilter(canReview: boolean) {
  const params = useSearchParams();
  return canReview && params?.get(reviewParam) === 'true';
}
