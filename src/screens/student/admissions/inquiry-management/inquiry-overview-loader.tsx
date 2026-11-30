'use client';

import dynamic from 'next/dynamic';

import { InquiryFormSkeleton } from './inquiry-form-skeleton';

export const loadInquiryOverviewForm = () =>
  import('./inquiry-overview-form').then((module) => module.InquiryOverviewForm);

// The owning management page retains Back, permissions, query errors and its draft guard.
export const InquiryOverviewForm = dynamic(loadInquiryOverviewForm, {
  loading: () => <InquiryFormSkeleton />,
});
