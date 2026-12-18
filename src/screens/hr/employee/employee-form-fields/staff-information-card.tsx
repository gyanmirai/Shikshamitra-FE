import type { GridProps, PaperProps } from '@mui/material';
import type { UseBooleanReturn } from 'src/hooks/use-boolean';

import { Iconify } from 'src/components/iconify';
import React, { useState, useEffect } from 'react';
import { alpha, useTheme } from '@mui/material/styles';
import { motion, AnimatePresence } from 'framer-motion';
import CustomTooltip from 'src/components/custom-tooltip';
import { Box, Grid, Paper, Typography, IconButton, LinearProgress } from '@mui/material';

export const SectionCard = ({
  title,
  children,
  headerContent = null,
  isLoading = false,
  paperProps = {},
  gridProps = {},
}: {
  title?: string;
  children: React.ReactNode;
  headerContent?: React.ReactNode;
  isLoading?: boolean;
  paperProps?: PaperProps;
  gridProps?: GridProps;
}) => {
  const theme = useTheme();

  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 1, md: 2 },
        mb: 1,
        position: 'relative',
        borderRadius: 2,
        border: `1px solid ${alpha(theme.palette.grey[500], 0.16)}`,
        boxShadow: '0px 4px 20px rgba(0, 0, 0, 0.05)',
        overflow: 'clip',
        transition: 'all 0.3s ease-in-out',
        '&:hover': {
          boxShadow: '0px 8px 30px rgba(0, 0, 0, 0.08)',
        },
        ...paperProps.sx,
      }}
    >
      {isLoading && (
        <LinearProgress sx={{ position: 'absolute', left: 0, top: 0, width: '100%', zIndex: 1 }} />
      )}
      <Box
        display="flex"
        justifyContent={title ? 'space-between' : 'end'}
        alignItems="center"
        mb={title || headerContent ? 2 : 0}
        sx={{
          borderBottom: title ? `1px dashed ${alpha(theme.palette.grey[500], 0.2)}` : 'none',
          pb: title ? 1 : 0,
        }}
      >
        {title && (
          <Typography variant="h6" fontWeight={700} color="text.primary">
            {title}
          </Typography>
        )}
        {headerContent}
      </Box>
      <Grid container {...gridProps} spacing={gridProps.spacing ?? 3} sx={{ ...gridProps.sx }}>
        {children}
      </Grid>
    </Paper>
  );
};
// Motion variants for subtle slide
const editButtonVariant = {
  hidden: { opacity: 0, x: -20 },
  visible: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -10 },
};

const actionButtonsVariant = {
  hidden: { opacity: 0, x: 20 },
  visible: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: 10 },
};
export const CardActions = ({
  isEdit,
  onCancel = () => {},
  onSave = async () => {},
  isLoading = false,
}: {
  isEdit: UseBooleanReturn;
  onSave?: () => Promise<void | boolean>;
  onCancel?: () => void;
  isLoading?: boolean;
}) => {
  const isNewLoading = isLoading && isEdit.value;
  const [isClickOnSave, setIsClickOnSave] = useState<string>('no');
  useEffect(() => {
    if (isClickOnSave === 'yes' && !isLoading) {
      isEdit.onFalse();
      setIsClickOnSave('no');
    }
  }, [isClickOnSave, isEdit, isLoading]);

  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', minHeight: 40 }}>
      <AnimatePresence mode="wait">
        {!isEdit.value && (
          <motion.div
            key="edit"
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={editButtonVariant}
            transition={{ duration: 0.3 }}
          >
            <CustomTooltip title="Edit" placement="top">
              <IconButton
                size="small"
                aria-label="Edit staff information"
                onClick={isEdit.onTrue}
                color="default"
              >
                <Iconify icon="solar:pen-bold" />
              </IconButton>
            </CustomTooltip>
          </motion.div>
        )}

        {isEdit.value && (
          <motion.div
            key="actions"
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={actionButtonsVariant}
            transition={{ duration: 0.3 }}
            style={{ display: 'flex', gap: 8 }}
          >
            <CustomTooltip title="Save" placement="top">
              <IconButton
                size="small"
                aria-label="Save staff information"
                onClick={async () => {
                  const isValid = await onSave();
                  if (typeof isValid === 'boolean' && !isValid) return;
                  setIsClickOnSave('yes');
                }}
                disabled={isNewLoading && isClickOnSave === 'yes'}
                color="primary"
              >
                <Iconify
                  icon={
                    isNewLoading && isClickOnSave === 'yes'
                      ? 'eos-icons:loading'
                      : 'solar:diskette-bold'
                  }
                  width={24}
                />
              </IconButton>
            </CustomTooltip>

            <CustomTooltip title="Cancel" placement="top">
              <IconButton
                size="small"
                aria-label="Cancel staff information changes"
                onClick={() => {
                  onCancel();
                  isEdit.onFalse();
                }}
                color="error"
              >
                <Iconify icon="solar:close-circle-bold" width={24} />
              </IconButton>
            </CustomTooltip>
          </motion.div>
        )}
      </AnimatePresence>
    </Box>
  );
};
