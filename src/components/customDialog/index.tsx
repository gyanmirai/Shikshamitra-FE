import type { RootState } from 'src/redux/store';
import type { Theme, SxProps } from '@mui/material/styles';
import type { PaperProps, DialogProps, DialogContentProps } from '@mui/material';

import { CONFIG } from 'src/config-global';
import Close from '@mui/icons-material/Close';
import { useTheme } from '@mui/material/styles';
import React, { useRef, useEffect, useContext } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import { isSessionRecoveryInProgress } from 'src/redux/auth/session-recovery';
import { Box, Dialog, IconButton, Typography, DialogContent } from '@mui/material';

import { Scrollbar } from '../scrollbar';
import CustomTooltip from '../custom-tooltip';
import { shouldBlockCustomDialogClose } from './close-guard';
import { InfoTooltipIcon } from '../custom-tooltip/info-tooltip-icon';
import { CompactHeaderHelpContext } from '../custom-tooltip/header-help-spacing';

import type { ScrollbarProps } from '../scrollbar';

type CustomDialogProps = Omit<DialogProps, 'title'> & {
  handleClose: (event?: {}, reason?: 'backdropClick' | 'escapeKeyDown') => void;
  title: React.ReactNode | string;
  titleIcon?: React.ReactNode;
  titleStatus?: React.ReactNode;
  titleInfo?: string;
  titleInfoPlacement?: 'bottom' | 'right';
  headerContent?: React.ReactNode;
  headerSx?: SxProps<Theme>;
  children: React.ReactNode;
  /** Allows stacked dialogs to give their body containers distinct IDs. */
  bodyId?: string;
  paperProps?: PaperProps;
  hasForm?: boolean;
  formProps?: { noValidate?: boolean; onSubmit?: (event: React.FormEvent) => void };
  disableClose?: boolean;
  showCloseButton?: boolean;
  closeButtonLabel?: string;
  closeOnBackdropClick?: boolean;
  /** Local form state, when supplied, must not consume or clear a parent form's dirty state. */
  hasUnsavedChanges?: boolean;
  /** Use a local close handler without clearing the parent form's dirty state. */
  guardUnsavedChanges?: boolean;
};

const CustomDialog = ({
  open,
  handleClose,
  title,
  titleIcon,
  titleStatus,
  titleInfo,
  titleInfoPlacement = 'bottom',
  headerContent,
  headerSx = [],
  children,
  bodyId = 'dialog-form',
  paperProps,
  hasForm = true,
  formProps,
  disableClose = false,
  showCloseButton = true,
  closeButtonLabel = 'close',
  closeOnBackdropClick = false,
  hasUnsavedChanges,
  guardUnsavedChanges = true,
  maxWidth = 'xs',
  ...props
}: CustomDialogProps) => {
  const theme = useTheme();
  const compactHeaderHelp = useContext(CompactHeaderHelpContext);
  const generatedTitleId = React.useId();
  const titleId = props['aria-labelledby'] ?? generatedTitleId;
  const infoLabel = typeof title === 'string' ? `${title} information` : 'Dialog information';
  const { sx, ...paper } = paperProps || {};
  const { isChanges } = useSelector((state: RootState) => state.confirmPopup);
  const dispatch = useDispatch();
  const isDirty = hasUnsavedChanges ?? isChanges;

  useEffect(() => {
    if (!open || !guardUnsavedChanges || !isDirty) return undefined;
    const warn = (event: BeforeUnloadEvent) => {
      if (!isSessionRecoveryInProgress()) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [open, guardUnsavedChanges, isDirty]);

  const handleCloseDialog = (e: {}, reason: 'backdropClick' | 'escapeKeyDown') => {
    if (shouldBlockCustomDialogClose(disableClose)) return;
    if (reason === 'backdropClick' && !closeOnBackdropClick) return;
    if (!guardUnsavedChanges) {
      handleClose(e, reason);
      return;
    }
    if (isDirty && window.confirm('Are you sure you want to leave this page?')) {
      handleClose(e, reason);
      if (hasUnsavedChanges === undefined) dispatch(setIsChanges(false));
    } else if (!isDirty) {
      handleClose(e, reason);
    }
  };

  const FormComponent = hasForm ? 'form' : 'div';
  return (
    <Dialog
      aria-labelledby={titleId}
      open={open}
      onClose={handleCloseDialog}
      fullWidth
      maxWidth={maxWidth}
      transitionDuration={{
        enter: theme.transitions.duration.shortest,
        exit: 0,
      }}
      PaperProps={{
        sx: {
          display: 'flex',
          outline: 0,
          overflow: 'hidden',
          flexDirection: 'column',
          '& .MuiDialogActions-root': { flexShrink: 0 },
          borderRadius: '16px', // Modern rounded corners
          boxShadow: theme.customShadows?.dialog || theme.shadows[24], // Premium shadow
          backgroundRepeat: 'no-repeat',
          // borderTop: `5px solid ${theme.palette.primary.main}`,
          backgroundImage: `url(${CONFIG.site.basePath}/assets/red-blur.png)`,
          backgroundPosition: 'bottom left',
          '& form, & > [data-dialog-body]': {
            minHeight: 0,
            display: 'flex',
            flex: '1 1 auto',
            flexDirection: 'column',
          },
          ...(sx || {}),
        },
        ...paper,
      }}
      {...props}
      disableEscapeKeyDown={disableClose || props.disableEscapeKeyDown}
    >
      <FormComponent
        id={bodyId}
        data-dialog-body=""
        style={{ minHeight: 0, maxHeight: 'inherit', display: 'flex', flexDirection: 'column' }}
        onSubmit={(e: React.FormEvent) => {
          e.preventDefault();
        }}
        {...(hasForm ? formProps : {})}
      >
        <Box sx={{ flexShrink: 0, ...(headerContent && { bgcolor: 'background.neutral' }) }}>
          <Box
            display="flex"
            alignItems="center"
            justifyContent="space-between"
            sx={[
              {
                flexShrink: 0,
                py: 2.1,
                px: 2,
                ...(!headerContent && { boxShadow: 'var(--shadows-3)' }),
              },
              ...(Array.isArray(headerSx) ? headerSx : [headerSx]),
            ]}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: compactHeaderHelp && titleInfoPlacement === 'bottom' ? 0.25 : 0.5,
                minWidth: 0,
                ...(titleStatus && { flexWrap: 'wrap', columnGap: 1, rowGap: 0 }),
              }}
            >
              {titleIcon && (
                <Box component="span" aria-hidden sx={{ display: 'inline-flex', flexShrink: 0, mr: 0.5 }}>
                  {titleIcon}
                </Box>
              )}
              <Typography id={titleId} variant="h6" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                {title}
              </Typography>
              {titleStatus}
              {titleInfo &&
                (titleInfoPlacement === 'right' ? (
                  <InfoTooltipIcon title={titleInfo} label={infoLabel} compact={compactHeaderHelp} />
                ) : (
                  <CustomTooltip subtleShadow arrow placement="bottom" title={titleInfo}>
                    <IconButton
                      size="small"
                      aria-label={infoLabel}
                      sx={{ color: 'info.main', flexShrink: 0, marginInlineStart: '-1px' }}
                    >
                      <InfoOutlined data-info-icon="" sx={{ fontSize: 18 }} />
                    </IconButton>
                  </CustomTooltip>
                ))}
            </Box>
            {showCloseButton && (
              <IconButton
                aria-label={closeButtonLabel}
                disabled={disableClose}
                onClick={() => handleCloseDialog({}, 'escapeKeyDown')}
                sx={{
                  transition: 'all 0.2s',
                  '&:hover': {
                    backgroundColor: theme.palette.action.hover,
                    transform: 'scale(1.1)',
                  },
                }}
              >
                <Close sx={{ fontSize: 20 }} />
              </IconButton>
            )}
          </Box>

          {headerContent && <Box sx={{ px: 2, pb: 2 }}>{headerContent}</Box>}
          <Box sx={{ borderBottom: 1, borderColor: 'divider' }} />
        </Box>

        {children}
      </FormComponent>
    </Dialog>
  );
};
export default CustomDialog;

export const DialogScrollContent = ({
  children,
  scrollBarProps = {},
  onSubmit,
  sx,
  ...props
}: {
  children: React.ReactNode;
  scrollBarProps?: ScrollbarProps;
  onSubmit?: () => void;
} & Omit<DialogContentProps, 'onSubmit'>) => {
  const ref = useRef<HTMLDivElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (onSubmit && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <Scrollbar ref={ref} {...scrollBarProps}>
      <DialogContent
        ref={ref}
        onKeyDown={handleKeyDown}
        sx={{
          p: 2, // Increased content padding for better readability
          ...sx,
        }}
        {...props}
      >
        {children}
      </DialogContent>
    </Scrollbar>
  );
};
