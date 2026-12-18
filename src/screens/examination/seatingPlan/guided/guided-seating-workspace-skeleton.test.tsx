import { it, expect, describe } from 'vitest';
import { render, screen } from '@testing-library/react';

import { GuidedSeatingWorkspaceSkeleton } from './guided-seating-workspace-skeleton';

describe('GuidedSeatingWorkspaceSkeleton', () => {
  it('announces loading through the skeleton without an extra progress indicator', () => {
    render(<GuidedSeatingWorkspaceSkeleton />);

    expect(screen.getByRole('status', { name: 'Loading seating plan workspace' })).toHaveAttribute(
      'aria-busy',
      'true'
    );
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByText('Loading seating plan workspace…')).not.toBeInTheDocument();
  });
});
