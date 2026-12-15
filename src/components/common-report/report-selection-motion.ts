import { keyframes } from '@mui/material/styles';

const entranceDuration = 0.25;
const itemStagger = 0.08;
const hiddenItem = { opacity: 0, y: 10 };
const visibleItem = { opacity: 1, y: 0 };

export const reportListVariants = {
  hidden: { opacity: 0, x: 20 },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      duration: entranceDuration,
      when: 'beforeChildren',
      staggerChildren: itemStagger,
    },
  },
  exit: { opacity: 0, x: -20, transition: { duration: 0.2 } },
};

export const reportCardVariants = { hidden: hiddenItem, visible: visibleItem };

const revealField = keyframes({
  from: { opacity: hiddenItem.opacity, transform: `translateY(${hiddenItem.y}px)` },
  to: { opacity: visibleItem.opacity, transform: 'none' },
});

export const reportFieldMotion = {
  '@media (prefers-reduced-motion: no-preference)': {
    '& > *': {
      animation: `${revealField} ${entranceDuration}s ease-out backwards`,
      animationDelay: 'var(--report-field-delay, 0s)',
    },
    '& > :nth-child(2)': {
      animationDelay: `calc(var(--report-field-delay, 0s) + ${itemStagger}s)`,
    },
    '& > :nth-child(3)': {
      animationDelay: `calc(var(--report-field-delay, 0s) + 2 * ${itemStagger}s)`,
    },
    '& > :nth-child(n+4)': {
      animationDelay: `calc(var(--report-field-delay, 0s) + 3 * ${itemStagger}s)`,
    },
    // Keep the entrance animation stable while fields receive focus. Toggling it off on focus
    // and back on blur restarts the animation each time a dropdown is opened or changed.
  },
};
