import { useId } from 'react';
import { useTheme } from '@mui/material/styles';

import { RoomBenchIllustration } from './RoomBenchIllustration';

const BENCH_ROW_HEIGHT = 156;
const FIRST_ROW_Y = 108;
const WALL_INSET = 8;
const CORNER_RADIUS = 12;
const DOOR_HINGE_Y = 48;
const DOOR_WIDTH = 36;

export function RoomLayoutCanvas({
  columns,
  students,
  zoom,
}: {
  columns: number[];
  students: number;
  zoom: number | 'fit';
}) {
  const titleId = useId();
  const benchId = `${titleId}-bench`;
  const { palette } = useTheme().vars;
  const columnWidth = Math.max(190, students * 36 + 44);
  const width = columns.length * columnWidth + 64;
  const maxRows = Math.max(...columns);
  const height = maxRows * BENCH_ROW_HEIGHT + 132;
  const total = columns.reduce((sum, rows) => sum + rows, 0);
  const innerCorner = WALL_INSET + CORNER_RADIUS;
  const rightWall = width - WALL_INSET;
  const backWall = height - WALL_INSET;
  const doorEndY = DOOR_HINGE_Y + DOOR_WIDTH;
  const wallPath = [
    `M${WALL_INSET} ${DOOR_HINGE_Y} V${innerCorner} Q${WALL_INSET} ${WALL_INSET} ${innerCorner} ${WALL_INSET}`,
    `H${rightWall - CORNER_RADIUS} Q${rightWall} ${WALL_INSET} ${rightWall} ${innerCorner}`,
    `V${backWall - CORNER_RADIUS} Q${rightWall} ${backWall} ${rightWall - CORNER_RADIUS} ${backWall}`,
    `H${innerCorner} Q${WALL_INSET} ${backWall} ${WALL_INSET} ${backWall - CORNER_RADIUS} V${doorEndY}`,
  ].join(' ');

  return (
    <svg
      role="img"
      aria-labelledby={titleId}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        display: 'block',
        width: zoom === 'fit' ? '100%' : `${zoom * 100}%`,
        height: `min(${50 * (zoom === 'fit' ? 1 : zoom)}vh, ${560 * (zoom === 'fit' ? 1 : zoom)}px)`,
        marginInline: 'auto',
        maxWidth: 'none',
      }}
    >
      <title
        id={titleId}
      >{`Room layout: ${columns.map((count, index) => `column ${index + 1} has ${count} benches`).join(', ')}. Each bench seats ${students} students. Total capacity ${total * students}. Benches align to the back. Door entry shown at the front left.`}</title>
      <defs>
        <g id={benchId}>
          <RoomBenchIllustration width={columnWidth - 44} students={students} />
        </g>
      </defs>
      <rect
        x={WALL_INSET}
        y={WALL_INSET}
        width={width - 2 * WALL_INSET}
        height={height - 2 * WALL_INSET}
        rx={CORNER_RADIUS}
        fill={palette.background.neutral}
      />
      <path d={wallPath} fill="none" stroke={palette.text.secondary} strokeWidth={2} />
      <path
        d={`M${WALL_INSET} ${DOOR_HINGE_Y} h${DOOR_WIDTH} a${DOOR_WIDTH} ${DOOR_WIDTH} 0 0 1 -${DOOR_WIDTH} ${DOOR_WIDTH}`}
        fill="none"
        stroke={palette.text.primary}
        strokeWidth={2}
      />
      <text x={WALL_INSET + DOOR_WIDTH + 10} y={70} fontSize={18} fill={palette.text.primary}>
        Door entry
      </text>
      <text
        x={width / 2}
        y={42}
        textAnchor="middle"
        fontSize={22}
        fontWeight={600}
        fill={palette.text.primary}
      >
        Front of room
      </text>
      {columns.map((count, column) => (
        <g key={column} transform={`translate(${column * columnWidth + 54},0)`}>
          <text
            x={(columnWidth - 44) / 2}
            y={92}
            textAnchor="middle"
            fontSize={20}
            fontWeight={600}
            fill={palette.text.primary}
          >
            Column {column + 1}
          </text>
          {Array.from({ length: count }, (_, row) => (
            <g
              key={row}
              transform={`translate(0,${FIRST_ROW_Y + (maxRows - count + row) * BENCH_ROW_HEIGHT})`}
            >
              <use href={`#${benchId}`} />
              <text
                x={(columnWidth - 44) / 2}
                y={137}
                textAnchor="middle"
                fontSize={18}
                fill={palette.text.secondary}
              >
                Bench {row + 1}
              </text>
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}
