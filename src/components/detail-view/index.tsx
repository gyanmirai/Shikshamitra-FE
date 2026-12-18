import type { ReactNode } from 'react';
import type { TypographyProps } from '@mui/material';
import type { Theme, SxProps } from '@mui/material/styles';

import { Box, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';

/** Read-only counterpart of the shared form section, matching the policy detail view. */
export function DetailSection({
  title,
  icon,
  iconSize = 16,
  iconContainerSize = 28,
  helpText,
  action,
  children,
  contentSpacing,
  sx,
  collapsible,
  defaultExpanded,
  onExpandedChange,
}: {
  title: string;
  icon: string;
  iconSize?: number;
  iconContainerSize?: number;
  helpText?: string;
  action?: ReactNode;
  children: ReactNode;
  contentSpacing?: number;
  sx?: SxProps<Theme>;
  collapsible?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
}) {
  return (
    <FormSectionCard
      collapsible={collapsible}
      defaultExpanded={defaultExpanded}
      onExpandedChange={onExpandedChange}
      title={title}
      icon={icon}
      iconSize={iconSize}
      iconContainerSize={iconContainerSize}
      descriptionTooltip={helpText}
      action={action}
      contentSpacing={contentSpacing}
      sx={[
        {
          minWidth: 0,
          boxShadow: 'none',
          bgcolor: 'background.paper',
          containerType: 'inline-size',
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </FormSectionCard>
  );
}

/** Columns respond to the actual section width, including in narrow dialogs and drawers. */
export function DetailGrid({
  children,
  desktopColumns = 3,
  desktopMinWidth = 960,
}: {
  children: ReactNode;
  desktopColumns?: number;
  desktopMinWidth?: number;
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr)',
        gap: 2,
        '@container (min-width: 440px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
        '@container (min-width: 680px)': { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' },
        [`@container (min-width: ${desktopMinWidth}px)`]: {
          gridTemplateColumns: `repeat(${desktopColumns}, minmax(0, 1fr))`,
        },
      }}
    >
      {children}
    </Box>
  );
}

export function DetailField({
  label,
  value,
  secondary,
  fullWidth = false,
  labelTypographyProps,
  labelAppearance = 'emphasized',
  layout = 'stacked',
}: {
  label: string;
  value?: ReactNode;
  secondary?: string;
  fullWidth?: boolean;
  labelTypographyProps?: Partial<TypographyProps>;
  labelAppearance?: 'standard' | 'emphasized';
  layout?: 'stacked' | 'inline';
}) {
  return (
    <Box
      sx={{
        minWidth: 0,
        ...(fullWidth && { gridColumn: '1 / -1' }),
        ...(layout === 'inline' && {
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) auto',
          alignItems: 'baseline',
          columnGap: 1,
        }),
      }}
    >
      <Typography
        variant="caption"
        component="div"
        color={labelAppearance === 'standard' ? 'text.secondary' : 'text.primary'}
        {...labelTypographyProps}
        sx={[
          labelAppearance === 'standard'
            ? { mb: layout === 'inline' ? 0 : 0.25 }
            : {
                mb: layout === 'inline' ? 0 : 0.5,
                fontWeight: 800,
                letterSpacing: '0.75px',
                lineHeight: 1.4,
                textTransform: 'uppercase',
              },
          ...(Array.isArray(labelTypographyProps?.sx)
            ? labelTypographyProps.sx
            : [labelTypographyProps?.sx]),
        ]}
      >
        {label}
      </Typography>
      <Typography
        variant="body2"
        color="text.primary"
        component="div"
        sx={{
          overflowWrap: 'anywhere',
          whiteSpace: 'pre-wrap',
          ...(layout === 'inline' && { textAlign: 'right', fontVariantNumeric: 'tabular-nums' }),
        }}
      >
        {value === null || value === undefined || value === '' ? '—' : value}
      </Typography>
      {secondary && (
        <Typography
          variant="caption"
          color="text.secondary"
          component="div"
          sx={layout === 'inline' ? { gridColumn: '1 / -1' } : undefined}
        >
          {secondary}
        </Typography>
      )}
    </Box>
  );
}
