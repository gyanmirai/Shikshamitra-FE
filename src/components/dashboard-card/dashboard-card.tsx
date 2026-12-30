import type { Theme, SxProps } from '@mui/material/styles';
import type { TypographyProps } from '@mui/material/Typography';

import React from 'react';
import Link from 'next/link';
import { useTheme } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';
import { Box, Card, Avatar, Typography } from '@mui/material';

import { InfoTooltipIcon } from '../custom-tooltip/info-tooltip-icon';
import { SubjectColorIndicator } from '../subject-color/SubejctColor';

interface LabelItem {
  name: string;
  color: 'success' | 'warning' | 'error' | 'info' | 'primary' | 'secondary' | 'default';
}

interface DashboardCardProps {
  title: string;
  value: string | number;
  icon: string;
  color?: string;
  bgColor?: string;
  href?: string;
  labels?: LabelItem[];
  description?: string;
  titleInfo?: string;
  showDetailIcons?: boolean;
  density?: 'default' | 'compact' | 'overview';
  valueTypographyProps?: TypographyProps;
  sx?: SxProps<Theme>;
}

export const DashboardCard = ({
  title,
  value,
  icon,
  color = 'primary.main',
  bgColor = 'primary.lighter',
  href = '',
  labels = [],
  description,
  titleInfo,
  showDetailIcons = true,
  density = 'default',
  valueTypographyProps,
  sx,
}: DashboardCardProps) => {
  const theme = useTheme();
  const overview = density === 'overview';
  const compact = density !== 'default';
  const { sx: valueSx, ...valueProps } = valueTypographyProps ?? {};

  const cardContent = (
    <Card
      aria-description={!href && !showDetailIcons ? titleInfo : undefined}
      sx={{
        p: overview ? 1.5 : compact ? 2 : 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: overview ? 'stretch' : 'flex-start',
        justifyContent: overview ? 'center' : undefined,
        gap: 1,
        height: '100%',
        minHeight: overview ? 84 : undefined,
        borderRadius: 2,
        position: 'relative',
        overflow: 'hidden',
        boxShadow: compact ? 'none' : theme.customShadows?.z1 || theme.shadows[1],
        border: `1px solid ${theme.palette.divider}`,
        transition: theme.transitions.create(['transform', 'box-shadow', 'border-color'], {
          duration: theme.transitions.duration.shorter,
        }),
        '&:hover': {
          transform: href && !compact ? 'translateY(-4px)' : 'none',
          boxShadow: compact
            ? 'none'
            : href
              ? theme.customShadows?.z12 || theme.shadows[8]
              : theme.customShadows?.z1 || theme.shadows[1],
          borderColor: href && !compact ? 'transparent' : theme.palette.divider,
          ...(overview && href ? { bgcolor: 'action.hover' } : {}),
        },
        cursor: href ? 'pointer' : 'default',
        ...sx,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: compact && !overview ? 'flex-start' : 'center',
          width: '100%',
          gap: compact ? 1 : 2,
        }}
      >
        {/* Icon/Avatar */}
        <Avatar
          variant="rounded"
          sx={{
            width: overview ? 36 : compact ? 32 : 40,
            height: overview ? 36 : compact ? 32 : 40,
            flexShrink: 0,
            order: density === 'compact' ? 1 : undefined,
            bgcolor: bgColor,
            color,
            borderRadius: overview ? 0.75 : 1.5,
          }}
        >
          <Iconify icon={icon} width={compact ? 20 : 28} aria-hidden="true" />
        </Avatar>

        {/* Content */}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {compact && (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                mb: overview ? 0.25 : 0.75,
                pr: showDetailIcons && href && titleInfo ? (overview ? 3 : 2) : 0,
              }}
            >
              <Typography
                variant="body2"
                color={overview ? 'text.primary' : 'text.secondary'}
                sx={{ flex: 1, fontWeight: overview ? 600 : undefined }}
              >
                {title}
              </Typography>
              {showDetailIcons && titleInfo && !href && (
                <InfoTooltipIcon title={titleInfo} label={`${title} information`} />
              )}
            </Box>
          )}
          <Typography
            variant="h6"
            {...valueProps}
            sx={[
              {
                fontWeight: overview ? 700 : compact ? 600 : 800,
                color: 'text.primary',
                letterSpacing: compact ? 0 : -0.5,
                mb: 0.25,
                ...(compact && {
                  fontSize: overview ? '1.375rem' : '1.25rem',
                  lineHeight: '28px',
                  fontVariantNumeric: 'tabular-nums',
                  overflowWrap: 'anywhere',
                }),
              },
              ...(Array.isArray(valueSx) ? valueSx : valueSx ? [valueSx] : []),
            ]}
          >
            {value}
          </Typography>

          {overview && description && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              {description}
            </Typography>
          )}

          {!compact && (
            <Typography
              variant="body2"
              sx={{
                color: 'text.secondary',
                fontWeight: 600,
                textTransform: 'capitalize',
              }}
            >
              {title}
            </Typography>
          )}
        </Box>
        {showDetailIcons && overview && href && (
          <Iconify
            icon="mdi:arrow-right"
            width={18}
            aria-hidden
            sx={{ color: 'text.secondary', flexShrink: 0 }}
          />
        )}
      </Box>

      {!overview && description && (
        <Typography
          variant={compact ? 'caption' : 'body2'}
          sx={{ color: 'text.secondary', lineHeight: 1.5, overflowWrap: 'anywhere' }}
        >
          {description}
        </Typography>
      )}

      {labels.length > 0 && (
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 1.5,
            mt: 'auto',
            width: '100%',
          }}
        >
          {labels.map((label, index) => (
            <Box
              key={index}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.75,
                py: 0.5,
                px: 1,
                borderRadius: 1,
              }}
            >
              <SubjectColorIndicator color={`${label.color}.main`} />
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                {label.name}
              </Typography>
            </Box>
          ))}
        </Box>
      )}
    </Card>
  );

  if (href) {
    const linkedCard = (
      <Box
        component={Link}
        href={href}
        aria-description={!showDetailIcons ? titleInfo : undefined}
        sx={{
          textDecoration: 'none',
          display: 'block',
          height: '100%',
          borderRadius: 2,
          '&:focus-visible': {
            outline: '2px solid',
            outlineColor: 'primary.main',
            outlineOffset: 2,
          },
        }}
      >
        {cardContent}
      </Box>
    );
    if (showDetailIcons && titleInfo && compact) {
      return (
        <Box sx={{ position: 'relative', height: 1, minWidth: 0 }}>
          {linkedCard}
          <Box sx={{ position: 'absolute', insetInlineEnd: overview ? 34 : 0, top: 0 }}>
            <InfoTooltipIcon title={titleInfo} label={`${title} information`} />
          </Box>
        </Box>
      );
    }
    return linkedCard;
  }

  return cardContent;
};
