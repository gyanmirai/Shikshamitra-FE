import { useRef, useEffect } from 'react';

// The editor rebuilds its payload on each render. Notify onboarding only when the serialized value changes.
export function useOnboardingValue<T>(value: T, onChange?: (value: T) => void) {
  const signature = JSON.stringify(value);
  const notify = useRef(onChange);
  notify.current = onChange;
  useEffect(() => {
    notify.current?.(JSON.parse(signature));
  }, [signature]);
}
