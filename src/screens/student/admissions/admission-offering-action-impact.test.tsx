import type { AdmissionOfferingListItem } from 'src/redux/student/admissions/admission-offerings-api';

import { it, expect, describe } from 'vitest';
import { render, screen } from '@testing-library/react';

import { AdmissionOfferingActionImpact } from './admission-offering-action-impact';

const offering = {
  code: 'ADM-GRADE-5',
  standardName: 'Grade 5',
  campusName: 'Main Campus',
  boardName: 'CBSE',
  mediumName: 'English',
  stageName: 'Primary',
  applicationCount: 12,
} as AdmissionOfferingListItem;

describe('AdmissionOfferingActionImpact', () => {
  it('explains that deactivation stops new intake without removing existing applications', () => {
    render(<AdmissionOfferingActionImpact action="deactivate" offering={offering} />);

    expect(screen.getByText(/Are you sure you want to deactivate this offering\?/)).toHaveTextContent(
      'New inquiries and applications will stop, but existing applications will remain available.'
    );
    expect(screen.queryByText(/ADM-GRADE-5|Grade 5|Current Usage/)).not.toBeInTheDocument();
  });

  it('highlights the activation target and explains the application consequence', () => {
    render(<AdmissionOfferingActionImpact action="activate" offering={offering} />);

    const target = screen.getByText('ADM-GRADE-5', { selector: 'strong' });
    expect(target).toBeVisible();
    expect(target.parentElement).toHaveTextContent(
      'Are You Sure You Want to Activate “ADM-GRADE-5”? This offering will become active for student applications.'
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Current usage|Main Campus|server will recheck/)
    ).not.toBeInTheDocument();
  });
});
