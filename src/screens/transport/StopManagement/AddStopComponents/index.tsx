import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import SubmitButton from 'src/components/submit-button';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { Box, Stack, Button, DialogActions } from '@mui/material';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';

import { useStopEditor } from './use-stop-editor';
import StopInformation from './StopManagementForm';
import { StopFareSection } from './stop-fare-section';
import RouteTopHeader from '../../ApplicationManagement/Components/TransportApplicationDetails/RouteTopHeader';

import type { IStopData } from '../Components/type';
import type { IRouteData } from '../../RouteManagement/Components/type';

interface AddStopIndexProps {
  onClose: (event: null, saved: boolean) => void;
  routeDetails?: IRouteData | null;
  editData?: IStopData | null;
  stopName?: string;
}

export default function AddStopIndex({
  onClose,
  routeDetails,
  editData,
  stopName,
}: AddStopIndexProps) {
  const { form, mediumId, zones, pricing, pricingBlocked } = useStopEditor({
    stop: editData,
    stopName,
    onSaved: () => onClose(null, true),
  });

  return (
    <BackPopUpChecked initialValues={form.initialValues} currentValues={form.values}>
      <Box
        component="form"
        noValidate
        onSubmit={form.handleSubmit}
        display="flex"
        flexDirection="column"
        flex={1}
        minHeight={0}
        aria-busy={form.isSubmitting}
      >
        <Scrollbar sx={{ flex: 1, minHeight: 0 }}>
          <Box sx={{ p: { xs: 1, sm: 2 } }}>
            <FormBusyRegion busy={form.isSubmitting} showOverlay={false}>
              <Stack spacing={2}>
                {routeDetails && <RouteTopHeader routeDetails={routeDetails} />}
                <StopInformation formik={form} zones={zones} />
                {mediumId && <StopFareSection form={form} pricing={pricing} />}
              </Stack>
            </FormBusyRegion>
          </Box>
        </Scrollbar>
        <DialogActions sx={{ px: { xs: 1, sm: 2 }, py: 1.5, borderTop: 1, borderColor: 'divider' }}>
          <Button
            type="button"
            variant="outlined"
            color="inherit"
            size="small"
            disabled={form.isSubmitting}
            onClick={() => onClose(null, false)}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
          >
            Cancel
          </Button>
          <SubmitButton
            type="submit"
            loading={form.isSubmitting}
            disabled={!mediumId || pricingBlocked}
          />
        </DialogActions>
      </Box>
    </BackPopUpChecked>
  );
}
