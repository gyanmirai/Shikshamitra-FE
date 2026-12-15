import type { FormikProps } from 'formik';
import type {
  CertificateDesign,
  CertificateDesignElement,
} from 'src/redux/student/records/student-certificate-design-api';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import CustomTooltip from 'src/components/custom-tooltip';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import {
  Radio,
  Stack,
  Button,
  TextField,
  IconButton,
  Typography,
  RadioGroup,
  FormControlLabel,
} from '@mui/material';

import DesignTextField from './design-text-field';
import DesignMeasurementField from './design-measurement-field';
import {
  pageSize,
  blockLabels,
  isVisibleBlock,
  addBrandingBlocks,
  changeOrientation,
  measurementLimits,
  defaultParticularText,
  customParticularFields,
} from './design-model';

export type DesignFormValues = { name: string; design: CertificateDesign };
export type EditorPanel = 'content' | 'branding' | 'layout';

const branding = [
  { value: 'none', label: 'None' },
  { value: 'logo', label: 'Logo only' },
  { value: 'banner', label: 'Banner only' },
  { value: 'both', label: 'Logo and banner' },
];

const alignments = ['left', 'center', 'right'].map((value) => ({
  value,
  label: value[0].toUpperCase() + value.slice(1),
}));

const measurements = [
  { name: 'x', label: 'Left (mm)' },
  { name: 'y', label: 'Top (mm)' },
  { name: 'width', label: 'Width (mm)' },
  { name: 'height', label: 'Height (mm)' },
  { name: 'fontSize', label: 'Font size (pt)' },
] as const;

type Props = {
  form: FormikProps<DesignFormValues>;
  panel: EditorPanel;
  selected?: CertificateDesignElement;
  onSelect: (id: string) => void;
  onBlockChange: (block: CertificateDesignElement) => void;
  onDesignChange: (design: CertificateDesign) => void;
  onResetLayout?: () => void;
  placeholders: string[];
  disabled: boolean;
};

export default function DesignControls({
  form,
  panel,
  selected,
  onSelect,
  onBlockChange,
  onDesignChange,
  onResetLayout,
  placeholders,
  disabled,
}: Props) {
  const { design } = form.values;
  const message = design.elements.find((block) => block.kind === 'message');
  const particulars = design.elements.find((block) => block.kind === 'particulars');
  const limits = selected && measurementLimits(selected, pageSize(design.orientation));
  const visible = design.elements.filter((block) => isVisibleBlock(block, design.brandingMode));
  const layers = visible.filter((block) => block.kind !== 'border');
  const selectedLayer = layers.findIndex((block) => block.id === selected?.id);
  const nameError = (form.touched.name || form.submitCount > 0) && form.errors.name;
  const setDesign = onDesignChange;

  function reorderLayer(direction: -1 | 1) {
    const neighbor = layers[selectedLayer + direction];
    if (!selected || !neighbor) return;
    setDesign({
      ...design,
      elements: design.elements.map((block) => {
        if (block.id === selected.id) return neighbor;
        return block.id === neighbor.id ? selected : block;
      }),
    });
  }

  function addBlock(kind: 'text' | 'border') {
    const { width, height } = pageSize(design.orientation);
    const border = kind === 'border';
    const id = crypto.randomUUID();
    setDesign({
      ...design,
      elements: [
        ...design.elements,
        {
          id,
          kind,
          x: border ? 5 : 14,
          y: border ? 5 : Math.floor(height * 0.83),
          width: border ? width - 10 : 50,
          height: border ? height - 10 : 10,
          fontSize: 10,
          align: 'left',
          ...(border ? {} : { text: 'Additional text' }),
        },
      ],
    });
    onSelect(id);
  }

  if (panel === 'content')
    return (
      <>
        <FormSectionCard
          title="Certificate Content"
          icon={GlobalIcons.documentIcon}
          descriptionTooltip="Name this template and tailor the message using values from certificate records."
        >
          <ShakingTextField error={Boolean(nameError)}>
            <TextField
              {...form.getFieldProps('name')}
              label="Template name"
              size="small"
              fullWidth
              disabled={disabled}
              required
              error={Boolean(nameError)}
              helperText={nameError || undefined}
            />
          </ShakingTextField>
          {message && (
            <DesignTextField
              label="Certificate message"
              value={message.text ?? ''}
              placeholders={placeholders}
              disabled={disabled}
              onChange={(text) => onBlockChange({ ...message, text })}
            />
          )}
          {selected?.kind === 'text' && (
            <DesignTextField
              label="Text block"
              value={selected.text ?? ''}
              placeholders={placeholders}
              disabled={disabled}
              onChange={(text) => onBlockChange({ ...selected, text })}
            />
          )}
        </FormSectionCard>
        {particulars && (
          <FormSectionCard
            title="Student Details"
            icon={GlobalIcons.studentProfile}
            descriptionTooltip="Customize how GR number, class, division and academic year appear."
          >
            <CustomSelect
              label="Details format"
              size="small"
              value={particulars.text == null ? 'standard' : 'custom'}
              options={[
                { value: 'standard', label: 'Standard rows' },
                { value: 'custom', label: 'Custom text' },
              ]}
              disabled={disabled}
              onChange={(value) =>
                onBlockChange({
                  ...particulars,
                  text: value === 'custom' ? defaultParticularText : null,
                })
              }
            />
            {particulars.text != null && (
              <DesignTextField
                label="Student details text"
                value={particulars.text}
                placeholders={placeholders.filter((key) => customParticularFields.includes(key))}
                disabled={disabled}
                helperText="Type @ to insert a field. Use Enter for a new line. Delete a field and its label to hide it."
                onChange={(text) => onBlockChange({ ...particulars, text })}
              />
            )}
          </FormSectionCard>
        )}
      </>
    );

  if (panel === 'branding')
    return (
      <FormSectionCard
        title="School Branding"
        icon={GlobalIcons.admissionDetails}
        descriptionTooltip="Choose which logo and banner from Institute Setup will appear in this template. School name and signatory are part of the certificate."
      >
        <Stack component="fieldset" spacing={1} sx={{ m: 0, minWidth: 0, p: 0, border: 0 }}>
          <Typography component="legend" variant="subtitle2" sx={{ mb: 0.5 }}>
            Letterhead images
          </Typography>
          <RadioGroup
            value={design.brandingMode}
            sx={{ gap: 1 }}
            onChange={(_, mode) =>
              setDesign(addBrandingBlocks(design, mode as CertificateDesign['brandingMode']))
            }
          >
            {branding.map(({ value, label }) => (
              <FormControlLabel
                key={value}
                value={value}
                label={label}
                control={<Radio size="small" />}
                disabled={disabled}
                sx={{
                  m: 0,
                  minHeight: 44,
                  px: 0.75,
                  border: 1,
                  borderRadius: 1,
                  borderColor: design.brandingMode === value ? 'primary.main' : 'divider',
                  bgcolor: design.brandingMode === value ? 'action.selected' : 'transparent',
                }}
              />
            ))}
          </RadioGroup>
        </Stack>
        <Typography variant="body2" color="text.secondary">
          Source · Institute Setup
        </Typography>
      </FormSectionCard>
    );

  return (
    <>
      <FormSectionCard
        title="Page Layout"
        icon={GlobalIcons.documentIcon}
        descriptionTooltip="Use the A4 canvas to move blocks and resize the selected block. Enter measurements for precise placement."
        action={
          onResetLayout && (
            <CustomTooltip title="Reset Page Layout to defaults">
              <IconButton
                size="small"
                aria-label="Reset Page Layout to defaults"
                disabled={disabled}
                onClick={onResetLayout}
                sx={{ minWidth: 44, minHeight: 44 }}
              >
                <Iconify icon={GlobalIcons.resetIcon} />
              </IconButton>
            </CustomTooltip>
          )
        }
      >
        <CustomSelect
          label="Orientation"
          size="small"
          value={design.orientation}
          options={[
            { value: 'portrait', label: 'A4 portrait' },
            { value: 'landscape', label: 'A4 landscape' },
          ]}
          disabled={disabled}
          onChange={(value) =>
            setDesign(changeOrientation(design, value as CertificateDesign['orientation']))
          }
        />
        <CustomSelect
          label="Block"
          size="small"
          value={selected?.id ?? ''}
          options={visible.map((block, index) => ({
            value: block.id,
            label:
              block.kind === 'text' || block.kind === 'border'
                ? `${blockLabels[block.kind]} ${index + 1}`
                : blockLabels[block.kind],
          }))}
          onChange={(id) => onSelect(String(id))}
        />
        {selected && limits && (
          <Stack
            gap={1.5}
            sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}
          >
            {measurements.map(({ name, label }) => (
              <DesignMeasurementField
                key={`${selected.id}-${name}`}
                label={label}
                value={selected[name]}
                {...limits[name]}
                disabled={disabled}
                onChange={(value) =>
                  onBlockChange({
                    ...selected,
                    [name]: value,
                  })
                }
              />
            ))}
            <CustomSelect
              label="Text alignment"
              size="small"
              options={alignments}
              value={selected.align}
              disabled={disabled}
              onChange={(value) =>
                onBlockChange({ ...selected, align: value as CertificateDesignElement['align'] })
              }
            />
          </Stack>
        )}
        {selectedLayer >= 0 && !disabled && (
          <Stack direction="row" gap={1} flexWrap="wrap">
            <Button
              type="button"
              size="small"
              variant="outlined"
              color="inherit"
              disabled={selectedLayer === 0}
              onClick={() => reorderLayer(-1)}
            >
              Move layer back
            </Button>
            <Button
              type="button"
              size="small"
              variant="outlined"
              color="inherit"
              disabled={selectedLayer === layers.length - 1}
              onClick={() => reorderLayer(1)}
            >
              Move layer forward
            </Button>
          </Stack>
        )}
        {!disabled && (
          <Stack direction="row" gap={1} flexWrap="wrap">
            <Button
              type="button"
              size="small"
              variant="outlined"
              color="inherit"
              disabled={design.elements.length >= 24}
              startIcon={<Iconify icon={GlobalIcons.addIcon} />}
              onClick={() => addBlock('text')}
            >
              Add text block
            </Button>
            {!design.elements.some((block) => block.kind === 'border') && (
              <Button
                type="button"
                size="small"
                variant="outlined"
                color="inherit"
                disabled={design.elements.length >= 24}
                onClick={() => addBlock('border')}
              >
                Add border
              </Button>
            )}
            {(selected?.kind === 'text' || selected?.kind === 'border') && (
              <Button
                type="button"
                size="small"
                color="inherit"
                onClick={() => {
                  setDesign({
                    ...design,
                    elements: design.elements.filter((block) => block.id !== selected.id),
                  });
                  onSelect('');
                }}
              >
                Remove selected block
              </Button>
            )}
          </Stack>
        )}
      </FormSectionCard>
      {selected?.kind === 'text' && (
        <FormSectionCard
          title="Text Block"
          descriptionTooltip="Enter additional wording for this block."
        >
          <DesignTextField
            label="Block text"
            value={selected.text ?? ''}
            disabled={disabled}
            placeholders={placeholders}
            onChange={(text) => onBlockChange({ ...selected, text })}
          />
        </FormSectionCard>
      )}
    </>
  );
}
