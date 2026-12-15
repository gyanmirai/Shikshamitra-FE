import { it, vi, expect, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';

import MiddlePanel from './MiddlePanel';

afterEach(() => vi.unstubAllGlobals());

it.each([
  { reduceMotion: false, expectedAnimation: true },
  { reduceMotion: true, expectedAnimation: false },
])(
  'matches the Academic card entrance with reduced motion set to $reduceMotion',
  ({ reduceMotion, expectedAnimation }) => {
    vi.stubGlobal('matchMedia', (media: string) => ({
      media,
      matches: reduceMotion && media === '(prefers-reduced-motion: reduce)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    render(
      <MiddlePanel
        animateSelection
        selectedCategory="summaries"
        selectedReport={null}
        onSelectReport={() => {}}
        subCategories={[
          {
            id: 'student-strength',
            name: 'Student Strength',
            categoryId: 'summaries',
            icon: '',
            render: () => null,
          },
        ]}
      />
    );

    const card = screen.getByRole('button', { name: 'Student Strength' });
    expect(Boolean(card.closest('[style*="translateY(10px)"]'))).toBe(expectedAnimation);
    expect(Boolean(card.closest('[style*="translateX(20px)"]'))).toBe(expectedAnimation);
  }
);
