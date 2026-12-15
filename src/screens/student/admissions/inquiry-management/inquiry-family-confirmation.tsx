'use client';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CancelButton from 'src/components/cancel-button';
import CustomTooltip from 'src/components/custom-tooltip';
import { Box, Button, DialogActions } from '@mui/material';
import { LoadingButton } from 'src/components/loading-button';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';

import { InquiryFamilyConfirmationBody } from './inquiry-family-confirmation-body';
import { inquiryFamilyConfirmationVisible } from './inquiry-family-confirmation-model';
import {
  useInquiryFamilyConfirmation,
  type InquiryFamilyConfirmationProps,
} from './use-inquiry-family-confirmation';

export function InquiryFamilyConfirmation(props: InquiryFamilyConfirmationProps) {
  const { inquiry, readOnly, listReview } = props;
  if (!listReview) {
    if (inquiry.hasLinkedSiblings || inquiry.siblingFamilyConfirmed)
      return <Label color="success">Siblings linked</Label>;
    if (!inquiryFamilyConfirmationVisible(inquiry, readOnly)) return null;
  }
  return <InquiryFamilyConfirmationContent key={inquiry.id} {...props} />;
}

function InquiryFamilyConfirmationContent(props: InquiryFamilyConfirmationProps) {
  const { listReview, readOnly } = props;
  const state = useInquiryFamilyConfirmation(props);
  const { formik } = state;
  const fromList = Boolean(listReview);
  const canAddSibling = !fromList || (!state.linked && !readOnly);
  const locked =
    state.loading ||
    state.saving ||
    state.discardOpen ||
    state.needsTargetRefresh ||
    Boolean(state.entryReason) ||
    state.staleTarget;
  const button = (
    <Button
      type="button"
      size="small"
      variant="outlined"
      startIcon={<Iconify icon={GlobalIcons.family} width={18} />}
      disabled={Boolean(state.entryReason)}
      onClick={() => state.load()}
    >
      Confirm Siblings
    </Button>
  );
  return (
    <>
      {!fromList &&
        (state.entryReason ? (
          <CustomTooltip title={state.entryReason} describeChild>
            <Box component="span" tabIndex={0} sx={{ display: 'inline-flex' }}>
              {button}
            </Box>
          </CustomTooltip>
        ) : (
          button
        ))}
      {state.open && (
        <CustomDialog
          open
          title={fromList ? 'Check Parent Details' : 'Confirm Siblings'}
          titleStatus={
            fromList && state.linked ? <Label color="success">Siblings linked</Label> : undefined
          }
          maxWidth="xs"
          titleInfo={
            fromList
              ? 'Review saved parent contacts and the inquiries in the family.'
              : 'Review the family before linking.'
          }
          titleInfoPlacement="right"
          handleClose={state.requestClose}
          guardUnsavedChanges={false}
          disableClose={state.saving}
          hasForm={canAddSibling}
          hasUnsavedChanges={state.hasUnsavedSelection}
          formProps={{
            noValidate: true,
            onSubmit: (event) => {
              event.preventDefault();
              event.stopPropagation();
              formik.submitForm();
            },
          }}
        >
          <DialogScrollContent>
            <InquiryFamilyConfirmationBody
              state={state}
              fromList={fromList}
              readOnly={!canAddSibling}
              locked={locked}
            />
          </DialogScrollContent>
          <DialogActions disableSpacing sx={{ flexWrap: 'wrap', gap: 1 }}>
            {canAddSibling || state.saving ? (
              <Button
                type="button"
                size="small"
                variant="outlined"
                startIcon={<Iconify icon={GlobalIcons.cancel} width={18} />}
                disabled={state.saving}
                onClick={state.requestClose}
              >
                {canAddSibling ? 'Cancel' : 'Close'}
              </Button>
            ) : (
              <CancelButton
                buttonText="Close"
                startIcon={<Iconify icon={GlobalIcons.cancel} width={18} />}
                onClick={state.requestClose}
              />
            )}
            {canAddSibling && (
              <LoadingButton
                type="submit"
                size="small"
                variant="contained"
                color="inherit"
                startIcon={<Iconify icon={GlobalIcons.assigned} width={18} />}
                loading={state.saving}
                disabled={locked || !state.selectedFamily?.children.length}
              >
                {fromList ? 'Add as sibling' : 'Confirm siblings'}
              </LoadingButton>
            )}
          </DialogActions>
        </CustomDialog>
      )}
      {state.discardOpen &&
        renderUnsavedConfirmation(state.keepEditing, state.close, {
          busy: state.saving,
          description: 'Your unsaved sibling selection will be lost.',
        })}
    </>
  );
}
