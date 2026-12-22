import { useRef, useState } from 'react';

type SalaryOperation = 'calculate' | 'save' | 'setup' | 'history' | 'activate';

export function useSalaryOperation() {
  // Block overlapping actions synchronously, even before React renders the busy state.
  const pending = useRef(false);
  const [active, setActive] = useState<SalaryOperation | null>(null);

  function tryBegin(action: SalaryOperation) {
    if (pending.current) return false;
    pending.current = true;
    setActive(action);
    return true;
  }

  function finish() {
    pending.current = false;
    setActive(null);
  }

  return {
    tryBegin,
    finish,
    operation: active === 'calculate' || active === 'save' ? active : null,
    setupRefreshing: active === 'setup',
    historyRefreshing: active === 'history',
    activating: active === 'activate',
  };
}
