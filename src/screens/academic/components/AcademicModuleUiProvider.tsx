'use client';

import LinearProgress from '@mui/material/LinearProgress';
import { lazy, useState, Suspense, useEffect } from 'react';

import {
  useAcademicLanguageTyping,
  AcademicLanguageTypingProvider,
} from './language-typing/AcademicLanguageTypingContext';

const AcademicLanguageTypingGuide = lazy(() =>
  import('./language-typing/AcademicLanguageTypingGuide').then((module) => ({
    default: module.AcademicLanguageTypingGuide,
  }))
);

function AcademicLanguageTypingGuideHost() {
  const { setupGuideOpen } = useAcademicLanguageTyping();
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (setupGuideOpen) setOpened(true);
  }, [setupGuideOpen]);

  if (!setupGuideOpen && !opened) return null;
  return (
    <Suspense fallback={setupGuideOpen ? (
      <LinearProgress
        aria-label="Loading language typing guide"
        sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 'modal' }}
      />
    ) : null}>
      <AcademicLanguageTypingGuide />
    </Suspense>
  );
}

type AcademicModuleUiProviderProps = {
  children: React.ReactNode;
};

export function AcademicModuleUiProvider({ children }: AcademicModuleUiProviderProps) {
  return (
    <AcademicLanguageTypingProvider>
      {children}
      <AcademicLanguageTypingGuideHost />
    </AcademicLanguageTypingProvider>
  );
}

