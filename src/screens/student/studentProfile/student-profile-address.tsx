import { useRef, useState, useEffect } from 'react';
import { ButtonBase, Typography } from '@mui/material';
import CustomTooltip from 'src/components/custom-tooltip';

export function StudentProfileAddress({ address }: { address: string }) {
  const textRef = useRef<HTMLSpanElement>(null);
  const [isClipped, setIsClipped] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const text = textRef.current;
    if (!text || expanded) return undefined;

    const measure = () =>
      setIsClipped(text.clientWidth > 0 && text.scrollHeight > text.clientHeight);
    measure();
    const observer =
      typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    observer?.observe(text);
    return () => observer?.disconnect();
  }, [address, expanded]);

  const interactive = isClipped || expanded;

  return (
    <CustomTooltip
      title={isClipped && !expanded ? address : ''}
      describeChild
      arrow
      placement="top"
      disableInteractive
      disableTouchListener
    >
      <ButtonBase
        type="button"
        disabled={!interactive}
        aria-expanded={interactive ? expanded : undefined}
        onClick={() => setExpanded((current) => !current)}
        sx={{
          maxWidth: '100%',
          display: 'block',
          textAlign: 'start',
          borderRadius: 0.5,
          '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
        }}
      >
        <Typography
          ref={textRef}
          component="span"
          variant="body2"
          sx={{
            display: expanded ? 'block' : '-webkit-box',
            overflow: 'hidden',
            overflowWrap: 'anywhere',
            WebkitBoxOrient: 'vertical',
            WebkitLineClamp: expanded ? undefined : 2,
          }}
        >
          {address}
        </Typography>
      </ButtonBase>
    </CustomTooltip>
  );
}
