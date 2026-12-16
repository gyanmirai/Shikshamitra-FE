import type { Ref } from 'react';
import type { SalaryTemplateRule, SalaryRuleOverride } from 'src/redux/hr/salary-template-api';

import { Iconify } from 'src/components/iconify';
import { ExpandMore } from '@mui/icons-material';
import {
  Box,
  Grid,
  Chip,
  Paper,
  Button,
  Select,
  Tooltip,
  MenuItem,
  TextField,
  Accordion,
  IconButton,
  Typography,
  InputLabel,
  FormControl,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';

import { contractLabel } from './salary-structure-builder-utils';

type Props = {
  hidden: boolean;
  rules: SalaryTemplateRule[];
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  customizing: boolean;
  canManage: boolean;
  busy: boolean;
  overrides: SalaryRuleOverride[];
  onReset: () => void;
  onCustomize: () => void;
  onOverride: (componentId: string, formulaType: string, value: number | null) => void;
  reasonInput: Ref<HTMLInputElement>;
  reasonError: boolean;
  customizationReason: string;
  onReasonBlur: () => void;
  onReasonChange: (reason: string) => void;
};

export function SalaryCustomization({
  hidden,
  rules,
  expanded,
  onExpandedChange,
  customizing,
  canManage,
  busy,
  overrides,
  onReset,
  onCustomize,
  onOverride,
  reasonInput,
  reasonError,
  customizationReason,
  onReasonBlur,
  onReasonChange,
}: Props) {
  const permittedRules = rules.filter((rule) =>
    ['BASIC', 'DEARNESS_ALLOWANCE', 'ORDINARY'].includes(rule.semanticType)
  );
  return (
    <Accordion
      disableGutters
      elevation={0}
      expanded={expanded}
      onChange={(_, open) => onExpandedChange(open)}
      sx={{
        display: hidden ? 'none' : undefined,
        border: 1,
        borderColor: 'divider',
        '&:before': { display: 'none' },
      }}
    >
      <AccordionSummary expandIcon={<ExpandMore />}>
        <Typography variant="subtitle1">Staff-specific customization</Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Box
          display="flex"
          justifyContent="space-between"
          gap={2}
          alignItems="center"
          flexWrap="wrap"
        >
          <Box>
            <Box display="flex" gap={1} alignItems="center" flexWrap="wrap">
              <Typography variant="subtitle2">Template adjustments</Typography>
              <Tooltip title="Basic, DA, and ordinary rows can be customized. Statutory and balancing rows stay locked.">
                <IconButton
                  size="small"
                  aria-label="About staff-specific customization"
                  sx={{ minWidth: 44, minHeight: 44 }}
                >
                  <Iconify icon="mdi:information-outline" />
                </IconButton>
              </Tooltip>
              {customizing && overrides.length ? (
                <Chip size="small" color="warning" label="Customized" />
              ) : null}
            </Box>
          </Box>
          {canManage ? (
            <Box display="flex" gap={1} flexWrap="wrap" sx={{ ml: 'auto' }}>
              {customizing ? (
                <Button size="small" startIcon={<Iconify icon="mdi:restore" />} onClick={onReset}>
                  Reset to template
                </Button>
              ) : null}
              <Button
                size="small"
                variant="outlined"
                startIcon={<Iconify icon="mdi:tune-variant" />}
                onClick={onCustomize}
                disabled={customizing}
              >
                Customize
              </Button>
            </Box>
          ) : null}
        </Box>
        {customizing ? (
          <Grid container spacing={1.5}>
            {permittedRules.map((rule) => {
              const override = overrides.find((item) => item.componentId === rule.componentId);
              return (
                <Grid key={rule.componentId} size={{ xs: 12, md: 6 }}>
                  <Paper variant="outlined" sx={{ p: 1.5 }}>
                    <Typography variant="subtitle2">{contractLabel(rule.semanticType)}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      Template: {contractLabel(rule.formulaType)} {rule.value ?? ''}
                    </Typography>
                    <Grid container spacing={1} mt={0.5}>
                      <Grid size={{ xs: 12, sm: 7 }}>
                        <FormControl fullWidth size="small" disabled={busy}>
                          <InputLabel id={`calculation-${rule.componentId}-label`}>
                            Calculation
                          </InputLabel>
                          <Select
                            labelId={`calculation-${rule.componentId}-label`}
                            label="Calculation"
                            value={override?.formulaType || rule.formulaType}
                            onChange={(event) =>
                              onOverride(
                                rule.componentId,
                                event.target.value,
                                override?.value ?? rule.value ?? 0
                              )
                            }
                          >
                            <MenuItem value="FIXED_AMOUNT">Fixed amount</MenuItem>
                            <MenuItem value="PERCENTAGE_OF_GROSS">Percent of gross</MenuItem>
                            <MenuItem value="PERCENTAGE_OF_BASIC">Percent of basic</MenuItem>
                          </Select>
                        </FormControl>
                      </Grid>
                      <Grid size={{ xs: 12, sm: 5 }}>
                        <TextField
                          fullWidth
                          size="small"
                          type="number"
                          label="Value"
                          value={override?.value ?? rule.value ?? 0}
                          onChange={(event) =>
                            onOverride(
                              rule.componentId,
                              override?.formulaType || rule.formulaType,
                              Number(event.target.value)
                            )
                          }
                        />
                      </Grid>
                    </Grid>
                  </Paper>
                </Grid>
              );
            })}
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                size="small"
                required={overrides.length > 0}
                label="Customization reason"
                name="customizationReason"
                autoComplete="off"
                inputRef={reasonInput}
                onBlur={onReasonBlur}
                error={reasonError}
                value={customizationReason}
                onChange={(event) => onReasonChange(event.target.value)}
                helperText={
                  reasonError
                    ? 'Add a reason for the staff-specific salary customization.'
                    : 'Required when any row differs from the source template.'
                }
              />
            </Grid>
          </Grid>
        ) : null}
      </AccordionDetails>
    </Accordion>
  );
}
