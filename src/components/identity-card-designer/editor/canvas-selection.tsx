import type { PointerEvent } from 'react';

import { useId } from 'react';
import { useTheme } from '@mui/material/styles';

import { handles } from './gesture-geometry';

import type { Handle } from './gesture-geometry';
import type { IdentityCardElement } from '../types';

export function CanvasSelection({
  element,
  selected,
  error,
  scale,
  onBegin,
  onSelect,
}: {
  element: IdentityCardElement;
  selected: boolean;
  error?: string;
  scale: number;
  onBegin: (event: PointerEvent<SVGElement>, id: string, handle?: Handle) => void;
  onSelect: () => void;
}) {
  const theme = useTheme();
  const descriptionId = useId();
  const { id, x, y, w, h, rotation = 0, locked } = element;
  const size = 9 / scale;
  return (
    <g transform={`rotate(${rotation} ${x + w / 2} ${y + h / 2})`}>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill="transparent"
        stroke={error ? theme.palette.error.main : selected ? '#1877F2' : 'transparent'}
        strokeWidth={(error ? 2 : 1.5) / scale}
        strokeDasharray={error ? `${4 / scale} ${2 / scale}` : undefined}
        role="button"
        tabIndex={0}
        aria-label={`Edit ${element.label || element.type}`}
        aria-describedby={error ? descriptionId : undefined}
        onClick={(event) => {
          if (event.detail === 0) onSelect();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            onSelect();
          }
        }}
        onPointerDown={(event) => onBegin(event, id)}
        style={{ cursor: locked ? 'not-allowed' : 'move' }}
      >
        {error && <desc id={descriptionId}>{error}</desc>}
      </rect>
      {selected && !locked && (
        <>
          {handles.map((handle) => {
            const hx = handle.includes('w') ? x : handle.includes('e') ? x + w : x + w / 2;
            const hy = handle.includes('n') ? y : handle.includes('s') ? y + h : y + h / 2;
            return (
              <rect
                key={handle}
                x={hx - size / 2}
                y={hy - size / 2}
                width={size}
                height={size}
                fill="white"
                stroke="#1877F2"
                strokeWidth={1 / scale}
                aria-label={`Resize ${element.label} ${handle}`}
                style={{ cursor: `${handle}-resize` }}
                onPointerDown={(event) => onBegin(event, id, handle)}
              />
            );
          })}
          <line
            x1={x + w / 2}
            y1={y}
            x2={x + w / 2}
            y2={y - 22 / scale}
            stroke="#1877F2"
            strokeWidth={1 / scale}
          />
          <circle
            cx={x + w / 2}
            cy={y - 22 / scale}
            r={size / 2}
            fill="white"
            stroke="#1877F2"
            strokeWidth={1 / scale}
            aria-label={`Rotate ${element.label}`}
            style={{ cursor: 'grab' }}
            onPointerDown={(event) => onBegin(event, id, 'rotate')}
          />
        </>
      )}
    </g>
  );
}
