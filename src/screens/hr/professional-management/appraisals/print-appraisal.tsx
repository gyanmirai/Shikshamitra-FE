import type { Detail } from 'src/redux/hr/appraisals-api';

import { Button } from '@mui/material';

import { statusLabel } from './fields';

export function evaluationText(review: Detail) {
  const plan = review.improvementPlan;
  return [
    'Confidential staff evaluation',
    review.cycleName,
    `${review.startsOn} to ${review.endsOn}`,
    `Staff member: ${review.employeeName}`,
    `Reviewer: ${review.reviewerName}`,
    `Status: ${statusLabel(review.status)} • Revision ${review.revision}`,
    `Record: ${review.id}`,
    'Reflection',
    review.reflection,
    ...review.criteria.flatMap((criterion, index) => {
      const rating = review.ratings?.[index];
      const original = review.originalRatings?.[index];
      return [
        `${criterion.name} (${criterion.weight}%) • ${rating?.score ?? 'Unrated'} / 5`,
        criterion.guidance,
        rating?.evidence,
        original && `Before correction: ${original.score} / 5 • ${original.evidence}`,
      ];
    }),
    `Weighted score: ${review.weightedScore ?? 'Unavailable'} / 5`,
    'Feedback',
    review.feedback,
    'Development plan',
    review.developmentPlan,
    plan &&
      `Improvement objective: ${plan.objective}\nSuccess measure: ${plan.successMeasure}\nSupport: ${plan.support}\nTarget: ${plan.dueDate}`,
    ...(review.followUps ?? []).map(
      (item) =>
        `${item.at.slice(0, 10)} • ${item.note}\n${item.completed ? 'Completed' : `Next check-in: ${  item.nextDate}`}`
    ),
    review.response && `Staff response: ${review.response}`,
    review.resolution && `Resolution: ${review.resolution}`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function PrintAppraisal({ review }: { review: Detail }) {
  if (
    review.isContributorOnly ||
    !review.ratings?.length ||
    !['Published', 'Acknowledged', 'Disputed', 'Resolved'].includes(review.status)
  )
    return null;

  function print() {
    // Isolate the printable record from the dashboard, other reviews and navigation.
    const frame = document.createElement('iframe');
    frame.title = 'Printable evaluation';
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
    document.body.appendChild(frame);
    const target = frame.contentWindow;
    if (!target) {
      frame.remove();
      return;
    }
    const page = target.document;
    page.title = 'Staff evaluation';
    page.body.style.cssText =
      'font: 11pt/1.5 sans-serif; white-space:pre-wrap; overflow-wrap:anywhere';
    page.body.textContent = evaluationText(review);
    target.addEventListener('afterprint', () => frame.remove(), { once: true });
    target.print();
    window.setTimeout(() => frame.remove(), 60000);
  }

  return (
    <Button size="small" variant="outlined" onClick={() => print()}>
      Print evaluation
    </Button>
  );
}
