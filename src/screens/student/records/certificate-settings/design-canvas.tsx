import type { PointerEvent } from 'react';
import type {
  CertificateDesign,
  CertificateDesignElement,
} from 'src/redux/student/records/student-certificate-design-api';

import { useRef, useState } from 'react';
import { Box, Stack, Paper } from '@mui/material';

import {
  pageSize,
  blockLabels,
  transformBlock,
  isVisibleBlock,
  customParticularFields,
} from './design-model';

type Props = {
  design: CertificateDesign;
  certificateLabel: string;
  zoom: number;
  selectedId?: string;
  onSelect: (id: string) => void;
  onChange: (block: CertificateDesignElement) => void;
  disabled: boolean;
};

const sampleFields: Record<string, string> = {
  studentname: 'Sample Student',
  grno: 'GR-001',
  admissionno: 'ADM-001',
  class: 'Class 8',
  division: 'A',
  academicyear: '2025–2026',
  organizationname: 'Sample School',
  certificateno: 'SAMPLE-001',
  issuedate: '15/06/2026',
  reason: 'School records',
  dob: '2013-06-15',
};
const sampleParticulars = [
  ['StudentName', 'Student name'],
  ['GRNo', 'General register number'],
  ['AdmissionNo', 'Admission / registration number'],
  ['Class', 'Class'],
  ['Division', 'Division'],
  ['AcademicYear', 'Academic year'],
  ['DOB', 'Date of birth'],
  ['Reason', 'Purpose / reason'],
];

const resolveSampleText = (text: string) =>
  text.replace(
    /\{\{\s*([a-z]+)\s*\}\}/gi,
    (token, name) => sampleFields[name.toLowerCase()] ?? token
  );

function blockContent(block: CertificateDesignElement, certificateLabel: string) {
  if (block.kind === 'border') return null;
  if (block.kind === 'title') return `${certificateLabel.toUpperCase()} CERTIFICATE`;
  if (block.kind === 'schoolName') return sampleFields.organizationname;
  if (block.kind === 'metadata')
    return `Certificate number: ${sampleFields.certificateno}   ·   Issue date: ${sampleFields.issuedate}`;
  if (block.kind === 'message' || block.kind === 'text') {
    if (block.text) return resolveSampleText(block.text);
    if (block.kind === 'message')
      return `This ${certificateLabel} Certificate is issued to Sample Student by Sample School.`;
  }
  if (block.kind === 'particulars')
    return (
      <Stack component="span" sx={{ display: 'flex', minWidth: 0 }}>
        {sampleParticulars.map(([key, name]) => {
          if (block.text != null && customParticularFields.includes(key)) {
            return key === 'GRNo' && block.text.trim() ? (
              <Box key={key} component="span" sx={{ py: 0.5, whiteSpace: 'pre-wrap' }}>
                {resolveSampleText(block.text)}
              </Box>
            ) : null;
          }
          return (
            <Box
              component="span"
              key={key}
              sx={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                borderBottom: 1,
                borderColor: 'grey.300',
                py: 0.5,
              }}
            >
              <Box component="span" sx={{ color: 'grey.700' }}>
                {name}
              </Box>
              <Box component="span">{sampleFields[key.toLowerCase()]}</Box>
            </Box>
          );
        })}
      </Stack>
    );
  return blockLabels[block.kind];
}

export default function DesignCanvas({
  design,
  certificateLabel,
  zoom,
  selectedId,
  onSelect,
  onChange,
  disabled,
}: Props) {
  const page = pageSize(design.orientation);
  const maximumWidth = ((design.orientation === 'portrait' ? 630 : 800) * zoom) / 100;
  const paper = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<CertificateDesignElement | null>(null);
  const gesture = useRef<{
    pointerId: number;
    block: CertificateDesignElement;
    mode: 'move' | 'se';
    startX: number;
    startY: number;
    scaleX: number;
    scaleY: number;
  } | null>(null);

  function start(
    event: PointerEvent<HTMLElement>,
    block: CertificateDesignElement,
    mode: 'move' | 'se'
  ) {
    if (event.button !== 0 || gesture.current) return;
    onSelect(block.id);
    const bounds = paper.current?.getBoundingClientRect();
    if (disabled || !bounds?.width || !bounds.height) return;
    if (event.pointerType !== 'mouse' && block.id !== selectedId) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      pointerId: event.pointerId,
      block,
      mode,
      startX: event.clientX,
      startY: event.clientY,
      scaleX: page.width / bounds.width,
      scaleY: page.height / bounds.height,
    };
  }

  function moved(event: PointerEvent<HTMLElement>) {
    const active = gesture.current;
    if (!active || active.pointerId !== event.pointerId) return undefined;
    if (Math.abs(event.clientX - active.startX) + Math.abs(event.clientY - active.startY) < 2)
      return active.block;
    return transformBlock(
      active.block,
      {
        x: (event.clientX - active.startX) * active.scaleX,
        y: (event.clientY - active.startY) * active.scaleY,
      },
      active.mode,
      page
    );
  }

  function stop(event: PointerEvent<HTMLElement>, cancelled = false) {
    const next = moved(event);
    if (!next) return;
    if (!cancelled && !disabled && next !== gesture.current?.block) onChange(next);
    gesture.current = null;
    setPosition(null);
  }

  const pointerHandlers = {
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const next = moved(event);
      if (next) setPosition(next);
    },
    onPointerUp: stop,
    onPointerCancel: (event: PointerEvent<HTMLElement>) => stop(event, true),
    onLostPointerCapture: (event: PointerEvent<HTMLElement>) => stop(event, true),
  };

  return (
    <Paper
      ref={paper}
      variant="outlined"
      role="region"
      aria-label="Certificate layout canvas"
      sx={{
        position: 'relative',
        width: {
          xs: `min(${zoom}cqw, ${maximumWidth}px)`,
          md: `min(${zoom}cqw, ${maximumWidth}px, ${(page.width / page.height) * zoom}cqh)`,
        },
        aspectRatio: `${page.width} / ${page.height}`,
        bgcolor: 'common.white',
        color: 'grey.900',
        borderRadius: 0.5,
        borderColor: 'divider',
        overflow: 'hidden',
        containerType: 'inline-size',
      }}
    >
      {design.elements
        .filter((block) => isVisibleBlock(block, design.brandingMode))
        .map((original, index) => {
          const block = position?.id === original.id ? position : original;
          const selected = block.id === selectedId;
          const border = block.kind === 'border';
          const branding = block.kind === 'logo' || block.kind === 'banner';
          const label = blockLabels[block.kind];
          return (
            <Box
              key={block.id}
              sx={{
                position: 'absolute',
                left: `${(100 * block.x) / page.width}%`,
                top: `${(100 * block.y) / page.height}%`,
                width: `${(100 * block.width) / page.width}%`,
                height: `${(100 * block.height) / page.height}%`,
                zIndex: border ? 0 : selected ? design.elements.length + 1 : index + 1,
              }}
            >
              <Box
                component="button"
                type="button"
                aria-label={`Select ${label}`}
                aria-pressed={selected}
                onClick={() => onSelect(block.id)}
                onPointerDown={(event) => start(event, original, 'move')}
                {...pointerHandlers}
                sx={{
                  width: 1,
                  height: 1,
                  p: 0.5,
                  m: 0,
                  textAlign: block.align,
                  fontFamily: 'inherit',
                  fontWeight: block.kind === 'title' ? 700 : 400,
                  fontSize: `clamp(8px, ${(block.fontSize * 35.28) / page.width}cqw, 28px)`,
                  lineHeight: 1.15,
                  color: 'inherit',
                  bgcolor: selected && !border ? 'grey.100' : 'transparent',
                  border: 1,
                  borderColor: selected
                    ? 'primary.main'
                    : border || branding
                      ? 'grey.400'
                      : 'transparent',
                  borderStyle: selected || border ? 'solid' : 'dashed',
                  overflow: 'hidden',
                  overflowWrap: 'anywhere',
                  whiteSpace: 'pre-wrap',
                  cursor: disabled ? 'pointer' : 'move',
                  touchAction: disabled || border || !selected ? 'pan-y' : 'none',
                  '&:focus-visible': { outline: '2px solid', outlineColor: 'info.main' },
                }}
              >
                {blockContent(block, certificateLabel)}
              </Box>
              {selected && !disabled && (
                <Box
                  component="span"
                  onPointerDown={(event) => start(event, original, 'se')}
                  {...pointerHandlers}
                  sx={{
                    position: 'absolute',
                    right: 0,
                    bottom: 0,
                    width: 18,
                    height: 18,
                    border: '2px solid',
                    borderColor: 'common.white',
                    bgcolor: 'primary.main',
                    cursor: 'nwse-resize',
                    touchAction: 'none',
                  }}
                />
              )}
            </Box>
          );
        })}
    </Paper>
  );
}
