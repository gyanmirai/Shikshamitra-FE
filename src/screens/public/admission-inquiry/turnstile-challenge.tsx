'use client';

import { useRef, useState, useEffect } from 'react';
import { Box, Stack, Button, Typography, useTheme, useMediaQuery } from '@mui/material';

type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      size: 'compact' | 'flexible';
      callback: (token: string) => void;
      'expired-callback': () => void;
      'error-callback': () => void;
      'timeout-callback': () => void;
      'response-field': boolean;
    }
  ) => string;
  remove: (widgetId: string) => void;
};

const getTurnstile = () => (window as Window & { turnstile?: TurnstileApi }).turnstile;
let loadingScript: Promise<TurnstileApi> | undefined;

function loadTurnstile() {
  const existing = getTurnstile();
  if (existing) return Promise.resolve(existing);
  if (!loadingScript) {
    loadingScript = new Promise<TurnstileApi>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      const fail = () => {
        window.clearTimeout(timeout);
        script.onload = null;
        script.onerror = null;
        script.remove();
        reject(new Error('Security verification could not load.'));
      };
      const timeout = window.setTimeout(fail, 15000);
      script.onload = () => {
        window.clearTimeout(timeout);
        const api = getTurnstile();
        if (api) resolve(api);
        else fail();
      };
      script.onerror = fail;
      document.head.appendChild(script);
    }).catch((error: unknown) => {
      loadingScript = undefined;
      throw error;
    });
  }
  return loadingScript;
}

export function TurnstileChallenge({
  siteKey,
  resetKey,
  onTokenChange,
}: {
  siteKey?: string | null;
  resetKey: number;
  onTokenChange: (token: string | null) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [retry, setRetry] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'verified' | 'error'>('loading');
  const theme = useTheme();
  const compact = useMediaQuery(theme.breakpoints.down('sm'));

  useEffect(() => {
    onTokenChange(null);
    if (!siteKey) return undefined;
    setStatus('loading');
    let active = true;
    let widgetId: string | undefined;
    let api: TurnstileApi | undefined;
    const invalidate = () => {
      if (!active) return;
      onTokenChange(null);
      setStatus('error');
    };
    loadTurnstile()
      .then((turnstile) => {
        if (!active || !container.current) return;
        api = turnstile;
        setStatus('ready');
        widgetId = turnstile.render(container.current, {
          sitekey: siteKey,
          action: 'public_inquiry',
          size: compact ? 'compact' : 'flexible',
          callback: (token) => {
            if (!active) return;
            onTokenChange(token);
            setStatus('verified');
          },
          'expired-callback': invalidate,
          'error-callback': invalidate,
          'timeout-callback': invalidate,
          'response-field': false,
        });
      })
      .catch(invalidate);
    return () => {
      active = false;
      if (widgetId !== undefined) api?.remove(widgetId);
      onTokenChange(null);
    };
  }, [compact, onTokenChange, resetKey, retry, siteKey]);

  return (
    <Stack spacing={1} alignItems="flex-start">
      <Typography variant="subtitle2">Security verification</Typography>
      {siteKey && <Box ref={container} sx={{ width: '100%' }} />}
      <Typography
        variant="body2"
        color={!siteKey || status === 'error' ? 'error.main' : 'text.secondary'}
        aria-live="polite"
      >
        {!siteKey && 'Security verification is temporarily unavailable. Please try again later.'}
        {siteKey && status === 'loading' && 'Loading security verification…'}
        {siteKey && status === 'ready' && 'Complete the security check to submit your inquiry.'}
        {siteKey && status === 'verified' && 'Security check complete.'}
        {siteKey && status === 'error' && 'Security check expired or could not load. Please retry.'}
      </Typography>
      {siteKey && status === 'error' && (
        <Button
          type="button"
          size="small"
          variant="outlined"
          onClick={() => setRetry((value) => value + 1)}
        >
          Retry security check
        </Button>
      )}
    </Stack>
  );
}
