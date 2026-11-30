import type {
  AdmissionPrintWritingArea,
  AdmissionPrintWritingField,
  AdmissionPrintHeaderBackgroundPart,
} from 'src/redux/student/admissions/admission-form-print-settings';

import { useId, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { MuiColorInput } from 'mui-color-input';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import {
  Box, Radio, Stack, Button, Divider, Checkbox, FormGroup, FormLabel,
  RadioGroup, Typography, FormControl, FormControlLabel,
} from '@mui/material';
import {
  ADMISSION_PRINT_PALETTES,
  ADMISSION_PRINT_WRITING_FIELDS,
  ADMISSION_PRINT_HEADER_BACKGROUND_PARTS,
} from 'src/redux/student/admissions/admission-form-print-settings';

import { hasAdmissionPrintPhotoField } from './form-print-model';
import {
  PrintSettingText,
  PrintSettingsGrid,
  PrintSettingsCard,
  PrintSettingsCards,
  PrintSettingSelect,
  PrintSettingNumber,
  PrintSettingToggle,
  PrintSettingsResetButton,
} from './admission-print-setting-controls';

import type { AdmissionPrintAdvancedTabProps } from './admission-print-advanced-types';

const ALIGNMENTS = [
  ['left', 'Left'],
  ['center', 'Centre'],
  ['right', 'Right'],
] as const;
const BACKGROUND_PRESETS = [
  ['School Blue', ADMISSION_PRINT_PALETTES['school-blue'].sectionFill],
  ['Soft Gray', ADMISSION_PRINT_PALETTES.neutral.sectionFill],
  ['Forest Green', ADMISSION_PRINT_PALETTES['forest-green'].sectionFill],
  ['Warm Sand', '#FFF2DB'],
] as const;

export function AdmissionPrintHeaderFooterSettings({
  settings,
  advanced,
  branding,
  form,
  onChange,
  onEditHeader,
  pageCount,
  update,
}: AdmissionPrintAdvancedTabProps) {
  const { header, photo, footer } = advanced;
  const backgroundParts =
    header.backgroundParts ??
    ADMISSION_PRINT_HEADER_BACKGROUND_PARTS.flatMap(([part]) =>
      part === 'admissionDetails' ? [] : [part]
    );
  const toggleBackgroundPart = (part: AdmissionPrintHeaderBackgroundPart, checked: boolean) =>
    update('header', {
      backgroundParts: checked
        ? [...backgroundParts, part]
        : backgroundParts.filter((item) => item !== part),
    });
  const [writingField, setWritingField] = useState<AdmissionPrintWritingField>('registrationNumber');
  const writingArea = header.writingAreas?.[writingField];
  const updateWritingArea = (patch: AdmissionPrintWritingArea) =>
    update('header', {
      writingAreas: {
        ...header.writingAreas,
        [writingField]: { ...writingArea, ...patch },
      },
    });
  const { showLogo, showBanner, bannerPlacement, bannerPages } = advanced.branding;
  const bannerPagesId = useId();
  const pageNumbers = [
    ...new Set([...Array.from({ length: pageCount ?? 1 }, (_, index) => index + 1), ...bannerPages]),
  ].sort((left, right) => left - right);
  const hasPhotoField = hasAdmissionPrintPhotoField(form.sections);
  const contactHelpId = useId();
  const contacts = [
    ['phone', 'School phone', branding.schoolPhone],
    ['email', 'School email', branding.schoolEmail],
    ['website', 'School website', branding.schoolWebsite],
  ] as const;
  return (
    <PrintSettingsCards>
      <PrintSettingsCard
        title="Heading Information"
        icon={GlobalIcons.admissionDetails}
        descriptionTooltip="Choose a background for the printed heading and change the answer space for each header field."
      >
        <FormControl component="fieldset">
          <FormLabel component="legend">Background presets</FormLabel>
          <RadioGroup
            aria-label="Background presets"
            value={header.backgroundColor?.toUpperCase() ?? ''}
            onChange={(_, backgroundColor) => update('header', { backgroundColor })}
            sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}
          >
            {BACKGROUND_PRESETS.map(([label, color]) => (
              <FormControlLabel
                key={color}
                value={color}
                control={<Radio size="small" />}
                label={
                  <Stack direction="row" alignItems="center" spacing={0.75}>
                    <Box
                      aria-hidden
                      sx={{ width: 16, height: 16, flexShrink: 0, border: 1, borderColor: 'divider', borderRadius: 0.5, bgcolor: color }}
                    />
                    <Typography variant="body2">{label}</Typography>
                  </Stack>
                }
                sx={{ m: 0, border: 1, borderRadius: 1, borderColor: header.backgroundColor?.toUpperCase() === color ? 'primary.main' : 'divider' }}
              />
            ))}
          </RadioGroup>
        </FormControl>
        <Stack direction="row" spacing={1} alignItems="center">
          <MuiColorInput
            label="Background color"
            size="small"
            fullWidth
            format="hex"
            isAlphaHidden
            value={header.backgroundColor ?? '#FFFFFF'}
            onChange={(backgroundColor) => {
              if (/^#[0-9a-f]{6}$/i.test(backgroundColor)) update('header', { backgroundColor });
            }}
          />
          <PrintSettingsResetButton
            title="Heading background"
            disabled={!header.backgroundColor && !header.backgroundParts}
            onReset={() => update('header', { backgroundColor: undefined, backgroundParts: undefined })}
          />
        </Stack>
        <FormControl component="fieldset">
          <FormLabel component="legend">Apply color to</FormLabel>
          <FormGroup sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            {ADMISSION_PRINT_HEADER_BACKGROUND_PARTS.map(([part, label]) => (
              <FormControlLabel
                key={part}
                label={label}
                sx={{ m: 0 }}
                control={
                  <Checkbox
                    size="small"
                    checked={backgroundParts.includes(part)}
                    onChange={(_, checked) => toggleBackgroundPart(part, checked)}
                  />
                }
              />
            ))}
          </FormGroup>
        </FormControl>
        {onEditHeader && (
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.edit} />}
            onClick={onEditHeader}
            sx={{ alignSelf: 'flex-start' }}
          >
            Edit header layout
          </Button>
        )}
        <Divider />
        <Typography variant="subtitle2">Writing areas</Typography>
        <PrintSettingSelect
          label="Header field"
          value={writingField}
          options={ADMISSION_PRINT_WRITING_FIELDS}
          onChange={setWritingField}
        />
        <PrintSettingNumber
          label="Writing width"
          value={writingArea?.widthPercent ?? 100}
          min={10}
          max={100}
          unit="%"
          onChange={(widthPercent) => updateWritingArea({ widthPercent })}
        />
        <Typography variant="body2">Writing style</Typography>
        <RadioGroup
          aria-label="Writing style"
          value={writingArea?.style ?? 'line'}
          onChange={(_, style) => updateWritingArea({ style: style === 'boxes' ? 'boxes' : 'line' })}
          sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}
        >
          {([['line', 'Simple line'], ['boxes', 'Square boxes']] as const).map(([style, label]) => (
            <FormControlLabel
              key={style}
              value={style}
              control={<Radio size="small" />}
              label={
                <Stack spacing={0.75}>
                  <Box aria-hidden="true" sx={{ display: 'flex', alignItems: 'end', height: 14 }}>
                    {style === 'line' ? (
                      <Box sx={{ width: 40, borderBottom: 1, borderColor: 'text.secondary' }} />
                    ) : (
                      [0, 1, 2, 3].map((index) => (
                        <Box key={index} sx={{ width: 10, height: 10, border: 1, borderColor: 'text.secondary' }} />
                      ))
                    )}
                  </Box>
                  <Typography variant="body2">{label}</Typography>
                </Stack>
              }
              sx={{
                m: 0, p: 0.5, border: 1, borderRadius: 1,
                borderColor: (writingArea?.style ?? 'line') === style ? 'primary.main' : 'divider',
              }}
            />
          ))}
        </RadioGroup>
        {!header[writingField] && (
          <PrintSettingToggle
            label="Show this field on the printed form"
            checked={false}
            onChange={(visible) => update('header', { [writingField]: visible })}
          />
        )}
      </PrintSettingsCard>
      <PrintSettingsCard
        defaultExpanded
        title="School Details"
        icon={GlobalIcons.building}
        action={
          <PrintSettingsResetButton
            title="School Details"
            onReset={() =>
              update('header', {
                continuation: 'compact',
                schoolName: true,
                address: true,
                phone: false,
                email: false,
                website: false,
              })
            }
          />
        }
        descriptionTooltip="Use the school identity configured in Institute Setup. These options do not change Institute Setup."
      >
        {branding.schoolName && (
          <Typography variant="subtitle2" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            {branding.schoolName}
          </Typography>
        )}
        <Stack spacing={1.5}>
          <PrintSettingToggle
            label="School header"
            checked={settings.showSchoolHeader}
            onChange={(showSchoolHeader) => onChange({ ...settings, showSchoolHeader })}
          />
          <PrintSettingSelect
            label="Continuation page header"
            value={header.continuation}
            options={[
              ['compact', 'Compact school header'],
              ['full', 'Full header'],
              ['none', 'No school header'],
            ]}
            onChange={(continuation) => update('header', { continuation })}
          />
        </Stack>
        {settings.showSchoolHeader && (branding.logoUrl || branding.bannerUrl) && (
          <>
            <Divider />
            <Stack spacing={1.5}>
              <Typography component="h3" variant="subtitle2">
                Logo &amp; Banner
              </Typography>
              <PrintSettingsGrid>
                {branding.logoUrl && (
                  <PrintSettingToggle
                    label="Logo"
                    checked={showLogo}
                    onChange={(value) => update('branding', { showLogo: value })}
                  />
                )}
                {branding.bannerUrl && (
                  <PrintSettingToggle
                    label="Banner"
                    checked={showBanner}
                    onChange={(value) => update('branding', { showBanner: value })}
                  />
                )}
              </PrintSettingsGrid>
              {branding.bannerUrl && showBanner && (
                <PrintSettingSelect
                  label="Banner pages"
                  value={bannerPlacement}
                  options={[
                    ['first', 'First page'],
                    ['every', 'Every page'],
                    ...(bannerPlacement === 'selected'
                      ? [['selected', 'Selected pages (saved)'] as const]
                      : []),
                  ]}
                  onChange={(placement) => update('branding', { bannerPlacement: placement })}
                />
              )}
              {branding.bannerUrl && showBanner && bannerPlacement === 'selected' && (
                <CustomSelect
                  name={bannerPagesId}
                  label="Pages with banner"
                  size="small"
                  fullWidth
                  multiple
                  disabledValues={bannerPages.length === 1 ? bannerPages : undefined}
                  value={bannerPages}
                  options={pageNumbers.map((page) => ({ value: page, label: `Page ${page}` }))}
                  onChange={(pages) => {
                    if (pages.length) {
                      update('branding', {
                        bannerPages: pages.map(Number).sort((left, right) => left - right),
                      });
                    }
                  }}
                />
              )}
            </Stack>
          </>
        )}
        <Divider />
        <Stack spacing={1.5}>
          <Typography component="h3" variant="subtitle2">
            School Information
          </Typography>
          <PrintSettingsGrid>
            <PrintSettingToggle
              label="School name"
              checked={header.schoolName}
              disabled={!settings.showSchoolHeader}
              onChange={(schoolName) => update('header', { schoolName })}
            />
            <PrintSettingToggle
              label="School address"
              checked={header.address}
              disabled={!settings.showSchoolHeader}
              onChange={(address) => update('header', { address })}
            />
            {contacts.map(([key, label, value]) => (
              <PrintSettingToggle
                key={key}
                label={label}
                checked={header[key]}
                disabled={!settings.showSchoolHeader || !value}
                descriptionId={!value ? contactHelpId : undefined}
                onChange={(checked) => update('header', { [key]: checked })}
              />
            ))}
          </PrintSettingsGrid>
          {contacts.some(([, , value]) => !value) && (
            <Typography id={contactHelpId} variant="caption" color="text.secondary">
              Add missing contact details in Institute Setup to print them.
            </Typography>
          )}
        </Stack>
      </PrintSettingsCard>
      <PrintSettingsCard
        title="Title & Admission Details"
        icon={GlobalIcons.admissionDetails}
        action={
          <PrintSettingsResetButton
            title="Title & Admission Details"
            onReset={() =>
              update('header', {
                subtitle: '',
                alignment: 'center',
                registrationNumber: true,
                date: true,
                board: false,
                medium: false,
                class: false,
                academicYear: false,
              })
            }
          />
        }
        descriptionTooltip="Use a print-specific title or leave it empty to use the form name. Academic details use the selected admission context."
      >
        <PrintSettingText
          label="Subtitle"
          value={header.subtitle}
          onChange={(subtitle) => update('header', { subtitle })}
        />
        <PrintSettingSelect
          label="Header alignment"
          value={header.alignment}
          options={ALIGNMENTS}
          onChange={(alignment) => update('header', { alignment })}
        />
        {(
          [
            ['registrationNumber', 'Registration number'],
            ['date', 'Date'],
            ['board', 'Board'],
            ['medium', 'Medium'],
            ['class', 'Class'],
            ['academicYear', 'Academic year'],
          ] as const
        ).map(([key, label]) => (
          <PrintSettingToggle
            key={key}
            label={label}
            checked={header[key]}
            onChange={(checked) => update('header', { [key]: checked })}
          />
        ))}
      </PrintSettingsCard>
      <PrintSettingsCard
        title="Photo Space"
        icon={GlobalIcons.image}
        action={
          hasPhotoField && (
            <PrintSettingsResetButton
              title="Photo Space"
              onReset={() =>
                update('photo', {
                  placement: 'header-top-right',
                  alignment: 'right',
                  width: 35,
                  height: 45,
                  caption: '',
                  useSaved: true,
                })
              }
            />
          )
        }
        descriptionTooltip="Set the printed photo size and position for photo questions added in Build form. Blank copies show the photo dimensions."
      >
        {hasPhotoField ? (
          <>
            <PrintSettingSelect
              label="Photo placement"
              value={photo.placement}
              disabled={!settings.showPhoto}
              options={[
                ['field', 'At the photo question'],
                ['first', 'Before questions'],
                ['last', 'After questions'],
                ['header-top-right', 'Top right of first-page header'],
              ]}
              onChange={(placement) => update('photo', { placement })}
            />
            <PrintSettingsGrid>
              <PrintSettingNumber
                label="Photo width"
                value={photo.width}
                min={20}
                max={55}
                unit="mm"
                disabled={!settings.showPhoto}
                onChange={(width) => update('photo', { width })}
              />
              <PrintSettingNumber
                label="Photo height"
                value={photo.height}
                min={25}
                max={70}
                unit="mm"
                disabled={!settings.showPhoto}
                onChange={(height) => update('photo', { height })}
              />
              <PrintSettingSelect
                label="Photo alignment"
                value={photo.placement === 'header-top-right' ? 'right' : photo.alignment}
                disabled={!settings.showPhoto || photo.placement === 'header-top-right'}
                options={ALIGNMENTS}
                onChange={(alignment) => update('photo', { alignment })}
              />
              <PrintSettingText
                label="Photo caption"
                value={photo.caption}
                disabled={!settings.showPhoto}
                onChange={(caption) => update('photo', { caption })}
              />
            </PrintSettingsGrid>
            <PrintSettingToggle
              label="Use saved student photo in filled copies"
              checked={photo.useSaved}
              disabled={!settings.showPhoto}
              onChange={(useSaved) => update('photo', { useSaved })}
            />
          </>
        ) : (
          <Typography variant="body2" color="text.secondary">
            Add a photo question in Build form to include a photo on the printed form.
          </Typography>
        )}
      </PrintSettingsCard>
      <PrintSettingsCard
        title="Footer"
        icon={GlobalIcons.documentIcon}
        action={
          <PrintSettingsResetButton
            title="Footer"
            onReset={() =>
              update('footer', {
                placement: 'every',
                alignment: 'right',
                pageNumbers: true,
                registrationReference: false,
                schoolName: false,
              })
            }
          />
        }
        descriptionTooltip="Choose footer placement and the references repeated on printed pages."
      >
        <PrintSettingsGrid>
          <PrintSettingSelect
            label="Footer pages"
            value={footer.placement}
            options={[
              ['every', 'Every page'],
              ['first', 'First page'],
              ['last', 'Last page'],
              ['none', 'No footer'],
            ]}
            onChange={(placement) => update('footer', { placement })}
          />
          <PrintSettingSelect
            label="Footer alignment"
            value={footer.alignment}
            disabled={footer.placement === 'none'}
            options={ALIGNMENTS}
            onChange={(alignment) => update('footer', { alignment })}
          />
        </PrintSettingsGrid>
        {(
          [
            ['pageNumbers', 'Page numbers'],
            ['registrationReference', 'Registration reference'],
            ['schoolName', 'School name in footer'],
          ] as const
        ).map(([key, label]) => (
          <PrintSettingToggle
            key={key}
            label={label}
            checked={footer[key]}
            disabled={footer.placement === 'none'}
            onChange={(checked) => update('footer', { [key]: checked })}
          />
        ))}
      </PrintSettingsCard>
    </PrintSettingsCards>
  );
}
