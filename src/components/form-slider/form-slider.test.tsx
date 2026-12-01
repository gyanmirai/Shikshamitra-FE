import type { ReactNode } from 'react';

import { it, vi, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { FormSlider } from './index';

const state = vi.hoisted(() => ({ reducedMotion: false }));
vi.mock('@mui/material', async (original) => ({
  ...(await original<typeof import('@mui/material')>()),
  useMediaQuery: () => state.reducedMotion,
  Slide: ({
    children,
    appear,
    direction,
    in: active,
    timeout,
  }: {
    children: ReactNode;
    appear?: boolean;
    direction: string;
    in?: boolean;
    timeout?: number;
  }) => (
    <div
      data-testid="slide"
      data-appear={appear}
      data-direction={direction}
      data-active={active}
      data-timeout={timeout}
    >
      {children}
    </div>
  ),
}));

beforeEach(() => {
  state.reducedMotion = false;
});

it('keeps the mounted panel when the active step moves to a different list index', () => {
  const panel = (step: number, steps: string[]) => (
    <FormSlider step={step} stepKey="address" steps={steps} isBackClick={false}>
      <input aria-label="Address" defaultValue="" />
    </FormSlider>
  );
  const view = render(panel(1, ['student', 'address']));
  fireEvent.change(screen.getByRole('textbox', { name: 'Address' }), {
    target: { value: 'Saved draft' },
  });
  view.rerender(panel(0, ['address']));
  expect(screen.getByRole('textbox', { name: 'Address' })).toHaveValue('Saved draft');
});

it('honors both caller-controlled entry and reduced motion', () => {
  const panel = (appear?: boolean) => (
    <FormSlider step={0} steps={['address']} isBackClick appear={appear}>
      <div>Address</div>
    </FormSlider>
  );
  const view = render(panel(false));
  expect(screen.getByTestId('slide')).toHaveAttribute('data-appear', 'false');
  expect(screen.getByTestId('slide')).toHaveAttribute('data-direction', 'right');
  view.rerender(panel());
  expect(screen.getByTestId('slide')).toHaveAttribute('data-appear', 'true');
  state.reducedMotion = true;
  view.rerender(panel(true));
  expect(screen.getByTestId('slide')).toHaveAttribute('data-appear', 'false');
});

it('hides an inactive panel while retaining its field and disables re-entry motion when requested', () => {
  const panel = (active: boolean) => (
    <FormSlider
      step={0}
      steps={['configure', 'preview']}
      isBackClick
      active={active}
      appear={false}
    >
      <input aria-label="Offering name" defaultValue="Draft" />
    </FormSlider>
  );
  const view = render(panel(true));
  const input = screen.getByRole('textbox', { name: 'Offering name' });
  fireEvent.change(input, { target: { value: 'Updated draft' } });
  view.rerender(panel(false));
  expect(screen.getByTestId('slide')).toHaveAttribute('data-active', 'false');
  expect(input).toBeInTheDocument();
  expect(screen.queryByRole('textbox', { name: 'Offering name' })).not.toBeInTheDocument();
  state.reducedMotion = true;
  view.rerender(panel(true));
  expect(screen.getByRole('textbox', { name: 'Offering name' })).toBe(input);
  expect(input).toHaveValue('Updated draft');
  expect(screen.getByTestId('slide')).toHaveAttribute('data-active', 'true');
  expect(screen.getByTestId('slide')).toHaveAttribute('data-timeout', '0');
});
