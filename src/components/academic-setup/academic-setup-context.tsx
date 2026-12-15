'use client';

import type { Board } from 'src/types/school';

import { useContext, createContext } from 'react';

type AcademicSetupContextValue = {
  isOnboarding: boolean;
  boards?: readonly Board[];
};

export const AcademicSetupContext = createContext<AcademicSetupContextValue>({
  isOnboarding: false,
});

export const useAcademicSetupContext = () => useContext(AcademicSetupContext);
