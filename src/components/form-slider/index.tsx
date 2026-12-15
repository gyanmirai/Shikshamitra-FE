'use client';

import type { BoxProps } from '@mui/material';

import { useRef } from 'react';
import { Box, Slide, useMediaQuery } from '@mui/material';

type FormSliderProps = {
  step: number;
  stepKey?: React.Key;
  steps: readonly unknown[];
  children: React.ReactElement;
  isBackClick: boolean;
  /** Keep the panel mounted while hiding it and play its entrance when it becomes active. */
  active?: boolean;
  appear?: boolean;
  containerProps?: BoxProps;
};

export const FormSlider = ({
  step,
  stepKey,
  steps,
  children,
  isBackClick,
  active = true,
  appear = true,
  containerProps = {},
}: FormSliderProps) => {
  const { sx = {}, hidden, ...props } = containerProps;
  const containerRef = useRef<HTMLElement>(null);
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

  return (
    <Box
      ref={containerRef}
      sx={{ p: 2, height: '100%', ...sx }}
      hidden={!active || hidden}
      {...props}
    >
      {steps.map(
        (_, index) =>
          index === step && (
            <Slide
              in={active}
              appear={appear && !reduceMotion}
              timeout={reduceMotion ? 0 : undefined}
              container={containerRef.current}
              direction={isBackClick ? 'right' : 'left'}
              key={stepKey ?? index}
            >
              {children}
            </Slide>
          )
      )}
    </Box>
  );
};
