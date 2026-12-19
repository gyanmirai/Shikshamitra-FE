import type { ReactNode } from 'react';

export type SetupFlowStep = { key: string; title: string };
export type SetupFlowStepState = 'complete' | 'pending' | 'deferred';
export type SetupFlowTask = {
  key: string;
  title: string;
  state?: SetupFlowStepState | 'unavailable';
  statusLabel?: string;
  href?: string;
};

export type SetupFlowShellProps = {
  steps: readonly SetupFlowStep[];
  activeStep: number;
  furthestStep: number;
  stepStates?: Readonly<Record<string, SetupFlowStepState>>;
  disabled: boolean;
  onStep: (index: number) => void;
  /** Tasks visible to the user in the active stage. */
  tasks?: readonly SetupFlowTask[];
  activeTaskKey?: string | null;
  onTask?: (key: string) => void;
  schoolCode: string;
  sidebarTitle: string;
  headerLabel: string;
  contextLabel?: string;
  navigationLabel?: string;
  children: ReactNode;
  footer: ReactNode;
  heightMode?: 'viewport' | 'container';
  fillContent?: boolean;
  density?: 'standard' | 'compact';
  contentMaxWidth?: number | 'none';
};
