import { Box, Divider } from '@mui/material';

import ActiveDaysSlider from './ActiveDaysSlider';
import SlotGroupTimesSection from './SlotGroupTimesSection';

import type { SlotConfigurationAccordionProps } from '../types';
import type { getSlotConfigurationErrors } from '../hooks/useSlotConfigurationErrors';

type Props = SlotConfigurationAccordionProps & {
  errors: ReturnType<typeof getSlotConfigurationErrors>;
};

export default function SlotGroupFields(props: Props) {
  const { config, configIndex, formik, disabled, classes, className, canConfigureSlots, errors } =
    props;
  const controlsDisabled = disabled || !className || !canConfigureSlots;
  const classLabel = classes.find((item) => item.id === className)?.name || 'Selected class';
  const prefix = `slotConfigurations[${configIndex}]`;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
      <ActiveDaysSlider
        fieldName={`${prefix}.weekRange`}
        value={config.weekRange}
        disabled={controlsDisabled}
        error={errors.weekRange}
        onChange={(value) => formik.setFieldValue(`${prefix}.weekRange`, value)}
        onBlur={() => formik.setFieldTouched(`${prefix}.weekRange`, true, false)}
      />
      <Divider />
      <SlotGroupTimesSection {...props} disabled={controlsDisabled} classLabel={classLabel} />
    </Box>
  );
}
