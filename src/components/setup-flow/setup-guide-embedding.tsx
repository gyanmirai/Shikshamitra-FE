'use client';

import type { ReactNode } from 'react';

import { useMemo, useContext, createContext } from 'react';

const SetupGuideEmbeddingContext = createContext<{
  embedded: boolean;
  setEditorOpen?: (open: boolean) => void;
  actionContainer?: HTMLElement | null;
}>({ embedded: false });

export function SetupGuideEmbeddingProvider({
  children,
  onEditorOpenChange,
  actionContainer,
}: {
  children: ReactNode;
  onEditorOpenChange: (open: boolean) => void;
  actionContainer?: HTMLElement | null;
}) {
  const value = useMemo(
    () => ({ embedded: true, setEditorOpen: onEditorOpenChange, actionContainer }),
    [onEditorOpenChange, actionContainer]
  );
  return (
    <SetupGuideEmbeddingContext.Provider value={value}>
      {children}
    </SetupGuideEmbeddingContext.Provider>
  );
}

export const useSetupGuideEmbedding = () => useContext(SetupGuideEmbeddingContext);
