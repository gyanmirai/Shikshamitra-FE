import type { ReactNode } from 'react';
import type { AdmissionPrintWritingField } from 'src/redux/student/admissions/admission-form-print-settings';

import { Page, Text, View, Image, Document } from '@react-pdf/renderer';
import { splitPdfScriptRuns } from 'src/components/customizabaleTable/indic-pdf-export';
import { resolveAdmissionPrintAdvancedSettings } from 'src/redux/student/admissions/admission-form-print-settings';

import { AdmissionPrintPageBorder } from './form-print-page-border';
import { getPrintInstructionRows } from './print-instructions-format';
import { AdmissionStandardPrintHeader } from './form-print-standard-header';
import { getAdmissionPrintHeaderElements } from './form-print-header-layout';
import {
  getPrintHeadingTextColor,
  usesStandardAdmissionPrintHeader,
} from './form-print-appearance';
import {
  printBoxCharacters,
  estimatePrintTextLines,
  estimatePrintTextHeight,
} from './form-print-text-layout';
import {
  PrintSectionStart,
  ContinuedPrintSection,
  continuedSectionTitle,
} from './form-print-continued-section';
import {
  PRINT_MM,
  advancedFieldRows,
  estimatedTableHeight,
  advancedPrintGeometry,
  advancedHeaderGeometry,
  getStandardPrintHeader,
  collectAdvancedPrintPhotos,
  formatAdmissionPrintPhotoSize,
} from './form-print-advanced-layout';

import type { AdvancedPrintCell } from './form-print-advanced-layout';
import type {
  AdmissionPrintField,
  AdmissionPrintSection,
  AdmissionPrintBranding,
  AdmissionPrintDocument,
} from './form-print-model';

type Props = {
  model: AdmissionPrintDocument;
  branding: AdmissionPrintBranding;
  baseFamily: string;
  devanagariFamily: string;
  standardTextRuns: (value: string) => ReactNode;
};
type Part = { key: string; nodes: ReactNode[]; table?: AdmissionPrintSection };

/** Explicit paper customization shares one flow for builder previews and blank/filled Pipeline copies. */
export function AdmissionAdvancedPaperTemplate({
  model,
  branding,
  baseFamily,
  devanagariFamily,
  standardTextRuns,
}: Props) {
  const options = resolveAdmissionPrintAdvancedSettings(model.settings.advanced);
  const geometry = advancedPrintGeometry(model, options);
  const { contentWidth, margins } = geometry;
  const fontSize = options.style.baseSize;
  const { textColor } = options.style;
  const { backgroundColor, backgroundParts } = options.header;
  const headingTextColor = getPrintHeadingTextColor(backgroundColor);
  const fullHeadingStyle =
    backgroundParts == null ? { backgroundColor, color: headingTextColor } : {};
  const headerPartStyle = (part: string) =>
    backgroundColor && backgroundParts?.some((item) => item === part)
      ? { backgroundColor, color: headingTextColor }
      : {};
  const { borderColor } = options.style;
  const boxed = model.settings.template === 'boxed-grid';
  const labelWeight = options.style.labelWeight === 'regular' ? 400 : 700;
  const defaultPadding = model.settings.layout === 'spacious' ? 10 : 7;
  const title = options.header.title.trim() || model.title;
  const copy =
    options.content.translations[model.language] ?? options.content.translations.en ?? {};
  const sectionNumbers = new Map(
    model.steps.flatMap((step) => step.sections).map((section, index) => [section.key, index + 1])
  );
  const sectionStepTitles = new Map(
    model.steps.flatMap((step) => step.sections.map((section) => [section.key, step.title]))
  );
  const tableStepTitle = (section: AdmissionPrintSection) =>
    options.flow.stepTitles && sectionStepTitles.get(section.key) !== section.title
      ? sectionStepTitles.get(section.key)
      : undefined;
  const familyFor = (value: string, family = options.style.fontFamily) => {
    if (/[\u0900-\u097f]/.test(value)) return devanagariFamily;
    if (/[\u0a80-\u0aff]/.test(value)) return baseFamily;
    switch (family) {
      case 'serif':
        return 'Times-Roman';
      case 'monospace':
        return 'Courier';
      case 'roboto':
        return 'AdmissionPrintRoboto';
      default:
        return baseFamily;
    }
  };
  const runs = (value: string, family = options.style.fontFamily) =>
    splitPdfScriptRuns(value).map((run, index) => (
      <Text key={index} style={{ fontFamily: familyFor(run.text, family) }}>
        {run.text}
      </Text>
    ));
  const displayValue = (field: AdmissionPrintField) => field.value;

  const {
    geometry: headerGeometry,
    referencePageWidth,
    baseSize: headerFontSize,
    fontFamily: headerFamily,
    assets,
    showBannerOnPage,
    address,
    contacts,
    schoolName,
    academicKeys,
    headerPhoto,
    firstBandHeight,
    laterBandHeight,
    fullHeaderHeight: defaultFullHeaderHeight,
    compactHeaderHeight: defaultCompactHeaderHeight,
    compactLogo,
    compactLogoSize,
    compactRegistrationWidth,
    footerHeight,
  } = advancedHeaderGeometry(model, branding, options, geometry);
  const { margins: headerMargins, contentWidth: headerWidth } = headerGeometry;
  const headerRuns = (value: string) => runs(value, headerFamily);
  const standardHeader = usesStandardAdmissionPrintHeader(
    model.settings.advanced,
    model.settings.paperSize
  )
    ? getStandardPrintHeader(model, branding, referencePageWidth, true, geometry.width)
    : undefined;
  // The page layout adds seven points after the header and measures from the body margin.
  const standardHeaderHeight = standardHeader
    ? Math.max(0, standardHeader.margin + standardHeader.height - margins.top - 7)
    : undefined;
  // Saved positions are relative to the original frame. Keep that coordinate system,
  // but reserve only the space occupied by the positioned elements in the PDF flow.
  const frameUsedHeight = (frame: ReturnType<typeof getAdmissionPrintHeaderElements>) =>
    Math.max(
      0,
      ...frame.elements.map(
        ({ placement }) =>
          ((placement.y + placement.height) * frame.height) / 100 + frame.top - headerMargins.top
      )
    );
  const headerFrame = (page: number) => getAdmissionPrintHeaderElements(model, branding, page);
  const hasPositionedHeader = (frame: ReturnType<typeof headerFrame>) =>
    frame.elements.some((item) => options.header.layout?.[item.key]);
  const firstHeaderFrame = headerFrame(1);
  const fullHeaderHeight = hasPositionedHeader(firstHeaderFrame)
    ? frameUsedHeight(firstHeaderFrame) + 8
    : defaultFullHeaderHeight;
  const laterHeaderPage = options.branding.bannerPages.find((page) => page > 1) ?? 2;
  const laterHeaderFrame = headerFrame(laterHeaderPage);
  const compactHeaderHeight = hasPositionedHeader(laterHeaderFrame)
    ? options.header.continuation === 'full'
      ? Math.max(defaultCompactHeaderHeight, frameUsedHeight(laterHeaderFrame) + 8)
      : defaultCompactHeaderHeight +
        Math.max(0, frameUsedHeight(laterHeaderFrame) + 5 - laterBandHeight)
    : defaultCompactHeaderHeight;
  const headerInset = (height: number) =>
    height ? Math.max(0, headerMargins.top + height - margins.top) : 0;
  const fullHeaderInset = standardHeaderHeight ?? headerInset(fullHeaderHeight);
  const compactHeaderInset = standardHeaderHeight ?? headerInset(compactHeaderHeight);
  const bodyCapacity =
    geometry.height -
    margins.top -
    margins.bottom -
    footerHeight -
    20 -
    Math.max(fullHeaderInset, compactHeaderInset);
  const photos =
    model.settings.showPhoto && ['first', 'last'].includes(options.photo.placement)
      ? collectAdvancedPrintPhotos(model)
      : [];
  const movedPhotos = photos.length > 0;
  const visibleFields = (fields: AdmissionPrintField[]) =>
    fields.filter(
      (field) =>
        field.kind !== 'photo' ||
        (model.settings.showPhoto && !movedPhotos && field !== headerPhoto?.field)
    );

  const photoAlignment = { left: 'flex-start', center: 'center', right: 'flex-end' } as const;
  const photoPosition = photoAlignment[options.photo.alignment];
  const renderPhoto = (
    field: AdmissionPrintField,
    maximumWidth = contentWidth,
    inHeader = false
  ) => {
    const photoFontSize = inHeader ? headerFontSize : fontSize;
    const width = Math.min(options.photo.width * PRINT_MM, maximumWidth);
    const height = (options.photo.height * width) / options.photo.width;
    return (
      <View
        key={field.key}
        wrap={false}
        style={{
          margin: inHeader ? 0 : 5,
          alignItems: 'center',
          alignSelf: options.photo.placement === 'field' ? photoPosition : undefined,
          maxWidth: maximumWidth,
          fontFamily: inHeader ? familyFor('', headerFamily) : undefined,
        }}
      >
        <View
          style={{
            width,
            height,
            borderWidth: 0.6,
            borderColor,
            padding: 4,
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          {model.mode === 'filled' && options.photo.useSaved && field.imageUrl ? (
            <Image
              src={field.imageUrl}
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            />
          ) : (
            <>
              <Text style={{ fontSize: photoFontSize - 2, textAlign: 'center' }}>
                {runs(model.labels.photo)}
              </Text>
              <Text style={{ fontSize: photoFontSize - 3, textAlign: 'center', marginTop: 2 }}>
                {runs(formatAdmissionPrintPhotoSize(width, height))}
              </Text>
            </>
          )}
        </View>
        <Text
          style={{
            maxWidth: width,
            fontSize: photoFontSize - 2,
            marginTop: 3,
            textAlign: 'center',
          }}
        >
          {runs(options.photo.caption || field.label || model.labels.photo)}
        </Text>
      </View>
    );
  };

  const writingLine = (
    label: string,
    value: string,
    fraction = 1,
    positioned = false,
    key?: AdmissionPrintWritingField | 'medium',
    slotWidth = headerWidth * fraction
  ) => {
    const area = key && key !== 'medium' ? options.header.writingAreas?.[key] : undefined;
    const partStyle = key ? headerPartStyle('admissionDetails') : {};
    const writingBorderColor = partStyle.color ?? borderColor;
    const writingWidth = area?.widthPercent ?? 100;
    const answerWidth = Math.max(1, slotWidth - 16 - label.length * headerFontSize * 0.6);
    const boxWidth = Math.min(headerFontSize + 3, (answerWidth * writingWidth) / 100);
    const boxCount = Math.max(1, Math.floor((answerWidth * writingWidth) / (100 * boxWidth)));
    return (
      <View
        key={label}
        style={{
          flexDirection: 'row',
          width: `${fraction * 100}%`,
          paddingRight: 10,
          marginTop: positioned ? 0 : 7,
          alignItems: 'flex-end',
          ...partStyle,
        }}
      >
        <Text style={{ fontSize: headerFontSize - 1, paddingRight: 6 }}>{headerRuns(label)}</Text>
        <View style={{ flex: 1, minHeight: headerFontSize + 3, justifyContent: 'flex-end' }}>
          <View style={{ width: `${writingWidth}%` }}>
            {area?.style === 'boxes' && !value ? (
              <View style={{ flexDirection: 'row' }}>
                {Array.from({ length: boxCount }, (_, index) => (
                  <View
                    key={index}
                    style={{
                      width: boxWidth,
                      height: boxWidth,
                      borderWidth: 0.5,
                      borderLeftWidth: index ? 0 : 0.5,
                      borderColor: writingBorderColor,
                    }}
                  />
                ))}
              </View>
            ) : (
              <View style={{ borderBottomWidth: 0.5, borderBottomColor: writingBorderColor }}>
                <Text style={{ fontSize: headerFontSize }}>{headerRuns(value || ' ')}</Text>
              </View>
            )}
          </View>
        </View>
      </View>
    );
  };
  const renderBrandingBand = (page: number, height: number, includeLogo: boolean) =>
    height > 0 ? (
      <View style={{ height, position: 'relative', marginBottom: 5 }}>
        {assets
          .filter((asset) => (asset.key === 'logo' ? includeLogo : showBannerOnPage(page)))
          .map((asset) => (
            <Image
              key={asset.key}
              src={asset.src}
              style={{
                position: 'absolute',
                left: `${asset.placement.x}%`,
                top: `${asset.placement.y}%`,
                width: `${asset.placement.width}%`,
                height: `${asset.placement.height}%`,
                objectFit: asset.placement.lockAspectRatio === false ? 'fill' : 'contain',
              }}
            />
          ))}
      </View>
    ) : null;
  const headerText = () => (
    <View style={{ textAlign: options.header.alignment, ...fullHeadingStyle }}>
      {schoolName ? (
        <Text
          style={{
            fontSize: options.style.titleSize,
            fontWeight: 700,
            marginBottom: 3,
            ...headerPartStyle('schoolName'),
          }}
        >
          {headerRuns(schoolName)}
        </Text>
      ) : null}
      {(
        [
          ['address', address],
          ['contactDetails', contacts],
        ] as const
      ).flatMap(([part, lines]) =>
        lines.map((line, index) => (
          <Text
            key={`${part}-${index}`}
            style={{ fontSize: headerFontSize - 1, marginBottom: 2, ...headerPartStyle(part) }}
          >
            {headerRuns(line)}
          </Text>
        ))
      )}
      <Text
        style={{
          fontSize: options.style.titleSize,
          fontWeight: 700,
          marginTop: 3,
          ...headerPartStyle('title'),
        }}
      >
        {headerRuns(title)}
      </Text>
      {options.header.subtitle ? (
        <Text style={{ fontSize: headerFontSize, marginTop: 2, ...headerPartStyle('subtitle') }}>
          {headerRuns(options.header.subtitle)}
        </Text>
      ) : null}
    </View>
  );

  const positionedHeader = (page: number) => {
    if (!options.header.layout || !Object.keys(options.header.layout).length) return null;
    const frame = page === 1 ? firstHeaderFrame : headerFrame(page);
    if (!hasPositionedHeader(frame)) return null;
    const headingItems = frame.elements.filter(({ key }) =>
      ['schoolName', 'address', 'phone', 'email', 'website', 'title', 'subtitle'].includes(key)
    );
    const headingTop = Math.min(...headingItems.map(({ placement }) => placement.y));
    const headingBottom = Math.max(
      ...headingItems.map(({ placement }) => placement.y + placement.height)
    );
    const rightPhoto = frame.elements.find(
      ({ key, placement }) =>
        key === 'photo' &&
        placement.x >= 50 &&
        placement.y < headingBottom &&
        placement.y + placement.height > headingTop
    );
    const headingWidth = rightPhoto
      ? Math.max(0, (rightPhoto.placement.x * frame.width) / 100 - 8)
      : frame.width;

    return (
      <View
        style={{
          width: frame.width,
          height: frameUsedHeight(frame),
          position: 'relative',
        }}
      >
        {fullHeadingStyle.backgroundColor && headingItems.length > 0 && (
          <View
            style={{
              position: 'absolute',
              left: frame.left - headerMargins.left,
              top: (headingTop * frame.height) / 100 + frame.top - headerMargins.top,
              width: headingWidth,
              height: ((headingBottom - headingTop) * frame.height) / 100,
              backgroundColor: fullHeadingStyle.backgroundColor,
            }}
          />
        )}
        {frame.elements.map(({ key, placement, src, field, text, value }) => {
          const position = {
            position: 'absolute' as const,
            left: (placement.x * frame.width) / 100 + frame.left - headerMargins.left,
            top: (placement.y * frame.height) / 100 + frame.top - headerMargins.top,
            width: (placement.width * frame.width) / 100,
          };
          if (src) {
            return (
              <Image
                key={key}
                src={src}
                style={{
                  ...position,
                  height: (placement.height * frame.height) / 100,
                  objectFit: placement.lockAspectRatio === false ? 'fill' : 'contain',
                }}
              />
            );
          }
          const heading = key === 'schoolName' || key === 'title';
          const part = ['phone', 'email', 'website'].includes(key) ? 'contactDetails' : key;
          return (
            <View key={key} wrap={false} style={position}>
              {field ? (
                renderPhoto(field, (frame.width * placement.width) / 100, true)
              ) : value !== undefined ? (
                writingLine(
                  text ?? '',
                  value,
                  1,
                  true,
                  key as AdmissionPrintWritingField | 'medium',
                  position.width
                )
              ) : (
                <Text
                  style={{
                    fontSize: heading
                      ? options.style.titleSize
                      : key === 'subtitle'
                        ? headerFontSize
                        : headerFontSize - 1,
                    fontWeight: heading ? 700 : 400,
                    textAlign: options.header.alignment,
                    color: fullHeadingStyle.color,
                    ...headerPartStyle(part),
                  }}
                >
                  {headerRuns(text ?? '')}
                </Text>
              )}
            </View>
          );
        })}
      </View>
    );
  };

  const fullHeader = (page: number) => (
    <View
      wrap={false}
      style={{
        ...(page === 1 && headerPhoto
          ? { minHeight: fullHeaderHeight }
          : { height: page === 1 ? fullHeaderHeight : compactHeaderHeight }),
        paddingBottom: 8,
        borderBottomWidth: 0.7,
        borderBottomColor: options.border.dividers ? borderColor : 'transparent',
      }}
    >
      {positionedHeader(page) ?? (
        <>
          {renderBrandingBand(page, page === 1 ? firstBandHeight : laterBandHeight, true)}
          {page === 1 && headerPhoto ? (
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: headerPhoto.gap }}>
              <View style={{ width: headerWidth - headerPhoto.width - headerPhoto.gap }}>
                {headerText()}
              </View>
              {renderPhoto(headerPhoto.field, headerPhoto.width, true)}
            </View>
          ) : (
            headerText()
          )}
          <View style={{ flexDirection: 'row' }}>
            {options.header.registrationNumber
              ? writingLine(
                  model.labels.registrationNumber,
                  model.registrationNumber,
                  options.header.date ? 0.65 : 1,
                  false,
                  'registrationNumber'
                )
              : null}
            {options.header.date
              ? writingLine(
                  model.labels.date,
                  '',
                  options.header.registrationNumber ? 0.35 : 1,
                  false,
                  'date'
                )
              : null}
          </View>
          {academicKeys.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {academicKeys.map((key) =>
                writingLine(model.labels[key], model.academicDetails[key] ?? '', 0.5, false, key)
              )}
            </View>
          ) : null}
        </>
      )}
    </View>
  );

  const renderPageHeader = () =>
    compactHeaderHeight > 0 ? (
      <View
        fixed
        style={{
          position: 'absolute',
          top: headerMargins.top,
          left: headerMargins.left,
          width: headerWidth,
          height: compactHeaderHeight,
        }}
        render={({ pageNumber }) => {
          if (pageNumber === 1) return null;
          if (options.header.continuation === 'full') return fullHeader(pageNumber);
          return (
            <View>
              {positionedHeader(pageNumber) ??
                renderBrandingBand(pageNumber, laterBandHeight, false)}
              {options.header.continuation === 'compact' && (
                <View
                  style={{
                    borderBottomWidth: 0.6,
                    borderBottomColor: options.border.dividers ? borderColor : 'transparent',
                    paddingBottom: 5,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    {compactLogo && (
                      <Image
                        src={compactLogo.src}
                        style={{
                          width: compactLogoSize,
                          height: compactLogoSize,
                          objectFit: 'contain',
                          marginRight: 7,
                        }}
                      />
                    )}
                    <View style={{ flex: 1, ...fullHeadingStyle }}>
                      {schoolName ? (
                        <Text
                          style={{
                            fontWeight: 700,
                            fontSize: headerFontSize,
                            ...headerPartStyle('schoolName'),
                          }}
                        >
                          {headerRuns(schoolName)}
                        </Text>
                      ) : null}
                      <Text style={{ fontSize: headerFontSize - 1, ...headerPartStyle('title') }}>
                        {headerRuns(title)}
                      </Text>
                    </View>
                    {!!compactRegistrationWidth && (
                      <View style={{ width: compactRegistrationWidth }}>
                        {writingLine(
                          model.labels.registrationNumber,
                          model.registrationNumber,
                          1,
                          false,
                          'registrationNumber',
                          compactRegistrationWidth
                        )}
                      </View>
                    )}
                  </View>
                  {options.header.registrationNumber &&
                    !compactRegistrationWidth &&
                    writingLine(
                      model.labels.registrationNumber,
                      model.registrationNumber,
                      1,
                      false,
                      'registrationNumber'
                    )}
                </View>
              )}
            </View>
          );
        }}
      />
    ) : null;
  const renderFooter = () =>
    footerHeight ? (
      <Text
        fixed
        style={{
          position: 'absolute',
          bottom: margins.bottom,
          left: margins.left,
          right: margins.right,
          height: footerHeight,
          fontSize: 8,
          fontFamily: familyFor(model.labels.page),
          textAlign: options.footer.alignment,
        }}
        render={({ pageNumber, totalPages }) => {
          if (
            (options.footer.placement === 'first' && pageNumber !== 1) ||
            (options.footer.placement === 'last' && pageNumber !== totalPages)
          )
            return '';
          return [
            options.footer.schoolName ? branding.schoolName : '',
            options.footer.formTitle ? title : '',
            options.footer.registrationReference && model.registrationNumber
              ? `${model.labels.registrationNumber} ${model.registrationNumber}`
              : '',
            options.footer.pageNumbers
              ? `${model.labels.page} ${pageNumber} ${model.labels.of} ${totalPages}`
              : '',
          ]
            .filter(Boolean)
            .join(' | ');
        }}
      />
    ) : null;

  const photoBlock = () => (
    <View
      key="photos"
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: photoPosition,
        marginVertical: 5,
      }}
    >
      {photos.map((field) => renderPhoto(field))}
    </View>
  );

  const renderChoices = (field: AdmissionPrintField) => {
    const choices = field.options?.length
      ? field.options
      : [
          { value: 'true', label: model.labels.yes },
          { value: 'false', label: model.labels.no },
        ];
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {choices.map((choice) => {
          const selected =
            model.mode === 'filled' &&
            (field.kind === 'checkbox'
              ? field.value === (choice.value === 'true' ? model.labels.yes : model.labels.no)
              : field.selectedValues?.includes(choice.value));
          return (
            <View
              key={choice.value}
              wrap={false}
              style={{ flexDirection: 'row', marginRight: 12, marginBottom: 4 }}
            >
              <View
                style={{
                  width: 9,
                  height: 9,
                  borderWidth: 0.6,
                  borderColor,
                  marginRight: 4,
                  marginTop: 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {selected ? <Text style={{ fontSize: 7, fontFamily: baseFamily }}>X</Text> : null}
              </View>
              <Text>{runs(choice.label)}</Text>
            </View>
          );
        })}
      </View>
    );
  };
  const renderAnswer = (field: AdmissionPrintField, availableWidth: number, padding: number) => {
    const settings = options.fields[field.code.toUpperCase()] ?? {};
    const compatibleDate =
      field.writingFormat !== 'date' ||
      model.mode === 'blank' ||
      !field.value ||
      /^\d{2}\/\d{2}\/\d{4}$/.test(field.value);
    const boxedAnswer =
      compatibleDate &&
      (settings.answerStyle === 'boxes' ||
        (settings.answerStyle !== 'line' &&
          boxed &&
          field.writingFormat &&
          field.writingFormat !== 'line'));
    if (field.kind === 'photo') return renderPhoto(field, availableWidth - padding * 2);
    if (field.kind === 'static') return null;
    if (
      (settings.answerStyle === 'checkboxes' ||
        (!['line', 'boxes'].includes(settings.answerStyle ?? '') &&
          (model.mode === 'blank' || options.copies.selectedChoices === 'mark'))) &&
      ((field.kind === 'choice' && field.options?.length) || field.kind === 'checkbox')
    )
      return renderChoices(field);
    if (
      boxedAnswer &&
      field.kind !== 'multiline' &&
      !/(RegistrationNumber|ApplicationNumber)$/i.test(field.bindingKey ?? '')
    ) {
      const capacity = Math.max(1, Math.floor((availableWidth - padding * 2) / 14));
      const wanted =
        field.writingFormat === 'date'
          ? 8
          : field.writingFormat === 'phone' || field.writingFormat === 'pan'
            ? 10
            : field.writingFormat === 'aadhaar'
              ? 12
              : capacity;
      const answerLetters =
        model.mode === 'filled' && field.value
          ? printBoxCharacters(
              field.writingFormat === 'date'
                ? field.value.replace(/\D/g, '') || field.value
                : field.value
            )
          : [];
      const count = Math.max(wanted, answerLetters.length);
      const letters = Array.from({ length: count }, (_, index) => answerLetters[index] ?? '');
      const rows = Array.from({ length: Math.ceil(count / capacity) }, (_, row) =>
        letters.slice(row * capacity, (row + 1) * capacity)
      );
      return (
        <View>
          {rows.map((row, rowIndex) => (
            <View key={rowIndex} style={{ flexDirection: 'row', marginBottom: 3 }}>
              {row.map((letter, index) => (
                <View
                  key={index}
                  style={{
                    width:
                      Math.min(18, (availableWidth - padding * 2) / Math.min(capacity, wanted)) - 1,
                    height: fontSize + 12,
                    marginRight: 1,
                    borderWidth: 0.5,
                    borderColor,
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ fontSize }}>{runs(letter || ' ')}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      );
    }
    const lineCount =
      settings.writingLines ??
      (field.kind === 'multiline' ? (model.settings.layout === 'spacious' ? 3 : 2) : 1);
    return (
      <View style={{ minHeight: fontSize + 10 }}>
        {model.mode === 'filled' && field.value ? (
          <Text
            orphans={2}
            widows={2}
            style={{
              borderBottomWidth: 0.5,
              borderBottomColor: borderColor,
              paddingBottom: 5,
            }}
          >
            {runs(displayValue(field))}
          </Text>
        ) : (
          Array.from({ length: lineCount }, (_, index) => (
            <View
              key={index}
              style={{
                height: fontSize + 10,
                borderBottomWidth: 0.5,
                borderBottomColor: borderColor,
              }}
            />
          ))
        )}
      </View>
    );
  };
  const renderField = (
    field: AdmissionPrintField,
    width: number,
    padding: number,
    destination?: string
  ) => {
    const settings = options.fields[field.code.toUpperCase()] ?? {};
    const label = `${field.label}${field.required && settings.showRequired !== false ? ' *' : ''}`;
    const inline =
      settings.labelPosition === 'inline' && field.kind !== 'photo' && field.kind !== 'static';
    return (
      <View
        key={field.key}
        style={{
          width: `${width * 100}%`,
          padding,
          borderWidth: options.border.fieldBorders && boxed ? 0.5 : 0,
          borderRightColor: borderColor,
        }}
      >
        <View style={{ flexDirection: inline ? 'row' : 'column' }}>
          <Text
            id={destination}
            minPresenceAhead={fontSize * 2}
            style={{
              width: inline ? '35%' : '100%',
              paddingRight: inline ? 7 : 0,
              fontSize: fontSize - 1,
              fontWeight: labelWeight,
              marginBottom: 4,
            }}
          >
            {runs(label)}
          </Text>
          <View style={{ width: inline ? '65%' : '100%' }}>
            {renderAnswer(field, contentWidth * width * (inline ? 0.65 : 1), padding)}
          </View>
        </View>
        {settings.showHelp && field.helpText ? (
          <Text style={{ fontSize: fontSize - 2, marginTop: 4 }}>{runs(field.helpText)}</Text>
        ) : null}
        {model.mode === 'blank' && settings.showConditional !== false && field.conditional ? (
          <Text style={{ fontSize: fontSize - 2, marginTop: 3 }}>
            {runs(model.labels.conditional)}
          </Text>
        ) : null}
      </View>
    );
  };
  const sectionHeading = (section: AdmissionPrintSection, link = true) => (
    <View
      wrap={false}
      minPresenceAhead={
        options.sections[section.code.toUpperCase()]?.keepHeading === false ? 0 : 50
      }
      style={{
        flexDirection: 'row',
        padding: 7,
        backgroundColor: options.style.sectionFill,
        borderWidth: options.border.sectionBorders ? 0.6 : 0,
        borderColor,
      }}
    >
      {options.flow.sectionNumbers ? (
        <Text style={{ width: 25, fontWeight: 700 }}>
          {String(sectionNumbers.get(section.key)).padStart(2, '0')}
        </Text>
      ) : null}
      <Text id={link ? `section:${section.key}` : undefined} style={{ flex: 1, fontWeight: 700 }}>
        {runs(section.title)}
      </Text>
    </View>
  );
  const continuationBodyHeight =
    geometry.height - margins.top - margins.bottom - compactHeaderInset - footerHeight - 14;
  const renderRegularSection = (
    section: AdmissionPrintSection,
    stepHeading: ReactNode,
    startNewPage: boolean
  ) => {
    const config = options.sections[section.code.toUpperCase()] ?? {};
    const padding = config.spacing ? (config.spacing === 'spacious' ? 10 : 6) : defaultPadding;
    const entries = section.entries
      .map((entry) => ({
        entry,
        rows: advancedFieldRows(section, visibleFields(entry.fields), options, model),
      }))
      .filter(({ rows }) => rows.length > 0);
    const keepHeading = config.keepHeading !== false;
    const sectionSpacing = config.spacing === 'spacious' ? 15 : 10;
    const tracker = { started: false };
    const heading = (
      <>
        <PrintSectionStart tracker={tracker} />
        {stepHeading}
        {sectionHeading(section)}
      </>
    );
    const estimateRowHeight = (row: AdvancedPrintCell[]) =>
      Math.max(
        0,
        ...row.map(({ field, width }) => {
          const fieldOptions = options.fields[field.code.toUpperCase()] ?? {};
          const cellWidth = contentWidth * width - padding * 2 - 2;
          const inline =
            fieldOptions.labelPosition === 'inline' &&
            field.kind !== 'photo' &&
            field.kind !== 'static';
          const answerWidth = cellWidth * (inline ? 0.65 : 1);
          const labelHeight =
            estimatePrintTextHeight(field.label, cellWidth * (inline ? 0.35 : 1), fontSize - 1) + 4;
          const answer =
            model.mode === 'blank' || options.copies.selectedChoices === 'mark'
              ? (field.options?.map((option) => option.label).join('    ') ?? field.value)
              : field.value;
          const writingLines = fieldOptions.writingLines ?? (field.kind === 'multiline' ? 3 : 1);
          let answerHeight = Math.max(
            (model.mode === 'blank' ? writingLines : 1) * (fontSize + 10),
            estimatePrintTextHeight(answer, answerWidth, fontSize) + 5
          );
          const usesBoxes =
            field.kind !== 'multiline' &&
            field.kind !== 'photo' &&
            field.kind !== 'static' &&
            !/(RegistrationNumber|ApplicationNumber)$/i.test(field.bindingKey ?? '') &&
            (fieldOptions.answerStyle === 'boxes' ||
              (boxed &&
                fieldOptions.answerStyle !== 'line' &&
                field.writingFormat &&
                field.writingFormat !== 'line'));
          if (usesBoxes && model.mode === 'filled') {
            const capacity = Math.max(1, Math.floor((answerWidth - padding * 2) / 14));
            answerHeight = Math.max(
              answerHeight,
              Math.ceil(printBoxCharacters(field.value).length / capacity) * (fontSize + 15)
            );
          }
          if (field.kind === 'static') answerHeight = 0;
          if (field.kind === 'photo') {
            const widthPoints = Math.min(options.photo.width * PRINT_MM, answerWidth);
            answerHeight =
              (options.photo.height * widthPoints) / options.photo.width +
              estimatePrintTextHeight(
                options.photo.caption || field.label,
                widthPoints,
                fontSize - 2
              ) +
              13;
          }
          const helpHeight =
            fieldOptions.showHelp && field.helpText
              ? estimatePrintTextHeight(field.helpText, cellWidth, fontSize - 2) + 4
              : 0;
          const conditionalHeight =
            model.mode === 'blank' && fieldOptions.showConditional !== false && field.conditional
              ? estimatePrintTextHeight(model.labels.conditional, cellWidth, fontSize - 2) + 3
              : 0;
          const height =
            (inline ? Math.max(labelHeight, answerHeight) : labelHeight + answerHeight) +
            helpHeight +
            conditionalHeight +
            padding * 2 +
            2;
          return height;
        })
      );
    const rowCanWrap = (row: AdvancedPrintCell[], headingHeight = 0) =>
      estimateRowHeight(row) + headingHeight > continuationBodyHeight;
    // Keep oversized sections flowing, even when a complete section is preferred.
    const wantsTogether = config.keepTogether ?? !options.flow.smartPageFitting;
    const estimatedHeight = entries.reduce(
      (height, { entry, rows }) =>
        height +
        rows.reduce((sum, row) => sum + estimateRowHeight(row), 0) +
        (entry.label
          ? estimatePrintTextHeight(entry.label, contentWidth - 2 * padding, fontSize) + 10
          : 0),
      estimatePrintTextHeight(section.title, contentWidth - 30, fontSize) +
        20 +
        sectionSpacing +
        (stepHeading ? fontSize + 22 : 0)
    );
    const keepSectionTogether = wantsTogether && estimatedHeight <= bodyCapacity * 0.8;
    const renderRow = (
      row: AdvancedPrintCell[],
      key: string,
      link: boolean,
      marginBottom = 0,
      canWrap = rowCanWrap(row)
    ) => (
      <View
        key={key}
        wrap={canWrap}
        style={{
          flexDirection: 'row',
          alignItems: 'stretch',
          marginBottom,
          borderLeftWidth: options.border.sectionBorders ? 0.5 : 0,
          borderRightWidth: options.border.sectionBorders ? 0.5 : 0,
          borderBottomWidth: options.border.fieldBorders ? 0.5 : 0,
          borderColor,
        }}
      >
        {row.map(({ field, width }) =>
          renderField(field, width, padding, link ? `field:${section.key}:${field.key}` : undefined)
        )}
      </View>
    );
    const nodes: ReactNode[] = keepHeading
      ? []
      : [
          <View key={`${section.key}-heading`} wrap={false}>
            {heading}
          </View>,
        ];

    // Give the paginator rows as direct siblings so a split section cannot compress its rows.
    entries.forEach(({ entry, rows: [firstRow, ...remainingRows] }, index) => {
      const key = `${section.key}-${entry.key}`;
      const withHeading = keepHeading && index === 0;
      const lastEntry = index === entries.length - 1;
      const headingHeight =
        (withHeading
          ? estimatePrintTextHeight(section.title, contentWidth - 30, fontSize) +
            16 +
            (stepHeading ? fontSize + 22 : 0)
          : 0) +
        (entry.label
          ? estimatePrintTextHeight(entry.label, contentWidth - 2 * padding, fontSize) + 10
          : 0);
      const firstRowCanWrap = rowCanWrap(firstRow, headingHeight);
      nodes.push(
        <View
          key={`${key}-first`}
          wrap={firstRowCanWrap}
          style={{ marginBottom: lastEntry && !remainingRows.length ? sectionSpacing : 0 }}
        >
          {withHeading && heading}
          {entry.label && (
            <Text
              minPresenceAhead={45}
              style={{ fontWeight: 700, paddingVertical: 5, paddingHorizontal: padding }}
            >
              {runs(entry.label)}
            </Text>
          )}
          {renderRow(firstRow, `${key}-0`, index === 0, 0, firstRowCanWrap)}
        </View>
      );
      remainingRows.forEach((row, rowIndex) => {
        const lastRow = lastEntry && rowIndex === remainingRows.length - 1;
        nodes.push(
          renderRow(row, `${key}-${rowIndex + 1}`, index === 0, lastRow ? sectionSpacing : 0)
        );
      });
    });
    if (keepSectionTogether) {
      return [
        <View key={`${section.key}-together`} wrap={false} break={startNewPage}>
          {nodes}
        </View>,
      ];
    }
    return [
      <ContinuedPrintSection
        key={`${section.key}-flow`}
        title={section.title}
        language={model.language}
        fontFamily={familyFor(section.title)}
        fontSize={fontSize}
        startNewPage={startNewPage}
        tracker={tracker}
      >
        {nodes}
      </ContinuedPrintSection>,
    ];
  };

  const tableFields = (section: AdmissionPrintSection) =>
    visibleFields(section.entries[0]?.fields ?? []);
  const tableFieldCaption = (field: AdmissionPrintField) => {
    const config = options.fields[field.code.toUpperCase()] ?? {};
    return [
      `${field.label}${field.required && config.showRequired !== false ? ' *' : ''}`,
      config.showHelp ? field.helpText : '',
      model.mode === 'blank' && config.showConditional !== false && field.conditional
        ? model.labels.conditional
        : '',
    ]
      .filter(Boolean)
      .join('\n');
  };
  const tableHeadingHeight = (section: AdmissionPrintSection) => {
    const fields = tableFields(section);
    return (
      33 +
      (tableStepTitle(section) ? fontSize + 14 : 0) +
      Math.max(
        ...fields.map(
          (field) =>
            estimatePrintTextLines(
              tableFieldCaption(field),
              contentWidth / Math.max(fields.length, 1) - 12,
              (fontSize - 1) * 0.6
            ) *
            (fontSize + 2)
        ),
        20
      )
    );
  };
  const renderTableHeading = (
    section: AdmissionPrintSection,
    link = true,
    showStepTitle = true,
    continued = false
  ) => (
    <View wrap={false}>
      {showStepTitle && tableStepTitle(section) ? (
        <Text style={{ fontSize: fontSize + 1, fontWeight: 700, paddingBottom: 7 }}>
          {runs(tableStepTitle(section)!)}
        </Text>
      ) : null}
      {sectionHeading(
        continued
          ? { ...section, title: continuedSectionTitle(section.title, model.language) }
          : section,
        link
      )}
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: options.style.sectionFill,
          borderBottomWidth: 0.5,
          borderColor,
        }}
      >
        {tableFields(section).map((field) => (
          <Text
            key={field.key}
            id={link ? `field:${section.key}:${field.key}` : undefined}
            style={{
              width: `${100 / Math.max(tableFields(section).length, 1)}%`,
              fontWeight: labelWeight,
              fontSize: fontSize - 1,
              padding: 6,
              borderWidth: options.border.fieldBorders ? 0.5 : 0,
              borderColor,
            }}
          >
            {runs(tableFieldCaption(field))}
          </Text>
        ))}
      </View>
    </View>
  );
  const renderTableRows = (section: AdmissionPrintSection, repeating = false) => {
    const headingHeight = tableHeadingHeight(section);
    return section.entries.map((entry, index) => {
      const fields = visibleFields(entry.fields);
      const widths = 1 / Math.max(fields.length, 1);
      const availableHeight =
        continuationBodyHeight - (repeating || index === 0 ? headingHeight : 0);
      const canWrap = fields.some((field) => {
        const answer =
          model.mode === 'filled'
            ? field.value
            : (field.options?.map((option) => option.label).join('    ') ?? '');
        const writingLines = options.fields[field.code.toUpperCase()]?.writingLines ?? 1;
        const answerHeight = Math.max(
          estimatePrintTextHeight(answer, contentWidth * widths - 12, fontSize) + 5,
          (model.mode === 'blank' ? writingLines : 1) * (fontSize + 10)
        );
        return answerHeight + 13 > availableHeight;
      });
      const row = (
        <View
          key={entry.key}
          wrap={canWrap}
          style={{
            flexDirection: 'row',
            marginBottom: !repeating && index === section.entries.length - 1 ? 10 : 0,
            borderLeftWidth: options.border.sectionBorders ? 0.5 : 0,
            borderBottomWidth: options.border.fieldBorders ? 0.5 : 0,
            borderColor,
          }}
        >
          {fields.map((field) => (
            <View
              key={field.key}
              style={{
                width: `${100 * widths}%`,
                padding: 6,
                borderRightWidth: options.border.fieldBorders ? 0.5 : 0,
                borderRightColor: borderColor,
              }}
            >
              {renderAnswer(field, contentWidth * widths, 6)}
            </View>
          ))}
        </View>
      );
      return { row, canWrap };
    });
  };

  const contentHeading = (label: string) => (
    <Text
      minPresenceAhead={40}
      style={{ fontWeight: 700, fontSize: fontSize + 1, marginBottom: 7 }}
    >
      {runs(label)}
    </Text>
  );
  const instructionRows = options.content.showInstructions
    ? getPrintInstructionRows(copy.instructionsHtml, copy.instructions)
    : [];
  const instructionTextStyle = {
    fontSize:
      options.content.instructionTextSize === 'default'
        ? fontSize
        : Number(options.content.instructionTextSize),
    fontWeight: options.content.instructionTextWeight === 'bold' ? 700 : 400,
    color:
      options.content.instructionTextColor === 'default'
        ? undefined
        : options.content.instructionTextColor,
  };
  const instructions = () =>
    instructionRows.length ? (
      <View key="instructions" style={{ marginVertical: 10 }}>
        <Text
          minPresenceAhead={40}
          style={{
            fontWeight: 700,
            fontSize:
              options.content.instructionHeadingSize === 'default'
                ? fontSize + 1
                : Number(options.content.instructionHeadingSize),
            marginBottom: 7,
            color:
              options.content.instructionTextColor === 'default'
                ? undefined
                : options.content.instructionTextColor,
          }}
        >
          {runs(model.labels.instructions)}
        </Text>
        {instructionRows.map(({ marker, depth, runs: rowRuns }, index) => (
          <View
            key={index}
            style={{ flexDirection: 'row', marginBottom: 4, marginLeft: Math.min(depth, 4) * 12 }}
          >
            {marker && (
              <Text style={{ ...instructionTextStyle, width: marker === '•' ? 12 : 22 }}>
                {runs(marker)}
              </Text>
            )}
            <Text style={{ ...instructionTextStyle, flex: 1 }} orphans={2} widows={2}>
              {rowRuns.flatMap(({ text, bold, italic, underline }, runIndex) =>
                splitPdfScriptRuns(text).map((run, scriptIndex) => {
                  const fontWeight = bold ? 700 : instructionTextStyle.fontWeight;
                  // The built-in oblique fonts only support Latin text. Embedded Indic fonts
                  // remain upright so those characters retain their original shapes.
                  const oblique = italic && /^[\x20-\x7e\xa0-\xff\n]+$/.test(run.text);
                  const obliqueFamily =
                    fontWeight === 700 ? 'Helvetica-BoldOblique' : 'Helvetica-Oblique';
                  return (
                    <Text
                      key={`${runIndex}:${scriptIndex}`}
                      style={{
                        fontFamily: oblique ? obliqueFamily : familyFor(run.text),
                        fontWeight: oblique ? 400 : fontWeight,
                        textDecoration: underline ? 'underline' : undefined,
                      }}
                    >
                      {run.text}
                    </Text>
                  );
                })
              )}
            </Text>
          </View>
        ))}
      </View>
    ) : null;
  const checklist = () =>
    options.content.showChecklist && copy.checklist?.some((item) => item.trim()) ? (
      <View key="checklist" style={{ marginVertical: 10 }}>
        {contentHeading(model.labels.checklist)}
        {copy.checklist
          .filter((item) => item.trim())
          .map((item, index) => (
            <View key={index} wrap={false} style={{ flexDirection: 'row', marginBottom: 6 }}>
              <View
                style={{
                  width: 9,
                  height: 9,
                  borderWidth: 0.5,
                  borderColor,
                  marginTop: 2,
                  marginRight: 6,
                }}
              />
              <Text style={{ flex: 1 }}>{runs(item)}</Text>
            </View>
          ))}
      </View>
    ) : null;
  const declaration = () =>
    options.content.showDeclaration && copy.declaration?.trim() ? (
      <View key="declaration" style={{ marginVertical: 10 }}>
        {contentHeading(model.labels.declaration)}
        <Text orphans={2} widows={2}>
          {runs(copy.declaration)}
        </Text>
      </View>
    ) : null;
  const customSignatures = (copy.customSignatureLabels ?? [])
    .map((label) => label.trim())
    .filter(Boolean);
  const signatureLines = [
    {
      key: 'parent',
      enabled: options.content.parentSignature,
      label: copy.parentLabel || model.labels.parentSignature,
      image: options.content.parentSignatureImage,
    },
    {
      key: 'office',
      enabled: options.content.officeSignature,
      label: copy.officeLabel || model.labels.officeSignature,
      image: options.content.officeSignatureImage,
    },
    ...customSignatures.map((label, index) => ({
      key: `custom-${index}`,
      enabled: true,
      label,
      image: undefined,
    })),
  ].filter(({ enabled }) => enabled);
  const signatures = () =>
    model.settings.showSignature && (signatureLines.length > 0 || options.content.signatureDate) ? (
      <View
        key="signatures"
        wrap={customSignatures.length > 0}
        style={{ marginTop: 18, marginBottom: 9 }}
      >
        {contentHeading(model.labels.signature)}
        {Array.from({ length: Math.ceil(signatureLines.length / 2) }, (_, index) => {
          const row = signatureLines.slice(index * 2, index * 2 + 2);
          return (
            <View
              key={row[0].key}
              wrap={false}
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                paddingTop: index === 0 ? 4 : 8,
              }}
            >
              {row.map(({ key, label, image }) => (
                <View key={key} style={{ width: row.length === 2 ? '43%' : '100%' }}>
                  {image ? (
                    <Image
                      src={image}
                      style={{ width: '100%', height: 28, objectFit: 'contain' }}
                    />
                  ) : (
                    <View
                      style={{
                        height: 28,
                        borderBottomWidth: 0.5,
                        borderBottomColor: borderColor,
                      }}
                    />
                  )}
                  <Text style={{ fontSize: fontSize - 1, paddingTop: 5 }}>{runs(label)}</Text>
                </View>
              ))}
            </View>
          );
        })}
        {options.content.signatureDate ? writingLine(model.labels.date, '', 0.45) : null}
      </View>
    ) : null;
  const officeUse = () =>
    options.content.showOfficeUse ? (
      <View
        key="office"
        style={{
          marginTop: 14,
          padding: 9,
          borderWidth: options.border.sectionBorders ? 0.7 : 0,
          borderColor,
        }}
      >
        {contentHeading(model.labels.officeUse)}
        {options.content.documentChecks ? (
          <View style={{ marginBottom: 7 }}>
            <Text minPresenceAhead={fontSize + 6} style={{ marginBottom: 5 }}>
              {runs(model.labels.documentChecks)}
            </Text>
            {(copy.checklist?.filter((item) => item.trim()) ?? []).map((item, index) => (
              <View key={index} wrap={false} style={{ flexDirection: 'row', marginBottom: 4 }}>
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderWidth: 0.5,
                    borderColor,
                    marginRight: 5,
                    marginTop: 2,
                  }}
                />
                <Text style={{ flex: 1 }}>{runs(item)}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {options.content.remarks ? (
          <View wrap={false}>
            <Text>{runs(model.labels.remarks)}</Text>
            <View style={{ height: 25, borderBottomWidth: 0.5, borderBottomColor: borderColor }} />
          </View>
        ) : null}
        {options.content.verificationDate ? (
          <View wrap={false}>{writingLine(model.labels.verificationDate, '', 0.6)}</View>
        ) : null}
        {options.content.stamp ? (
          <View
            wrap={false}
            style={{
              alignSelf: 'flex-end',
              width: 105,
              height: 65,
              borderWidth: 0.5,
              borderColor,
              justifyContent: 'center',
              alignItems: 'center',
              marginTop: 8,
            }}
          >
            <Text style={{ fontSize: fontSize - 1 }}>{runs(model.labels.stamp)}</Text>
          </View>
        ) : null}
      </View>
    ) : null;

  const parts: Part[] = [];
  let regular: Part = { key: 'body-0', nodes: [] };
  const push = (node: ReactNode) => {
    if (node) regular.nodes.push(node);
  };
  const newPageBlock = (key: string, node: ReactNode) => {
    if (node)
      push(
        <View key={key} break={regular.nodes.length > 0 || parts.length > 0}>
          {node}
        </View>
      );
  };
  if (
    options.content.instructionsPlacement === 'first' ||
    (options.content.instructionsPlacement === 'section' &&
      !model.steps.some((step) =>
        step.sections.some(
          (section) =>
            section.code.toUpperCase() === options.content.instructionSection.toUpperCase()
        )
      ))
  )
    push(instructions());
  if (options.content.instructionsPlacement === 'separate-page' && instructions()) {
    push(instructions());
    push(<View key="after-instructions" break />);
  }
  if (options.content.checklistPlacement === 'first') push(checklist());
  if (movedPhotos && options.photo.placement === 'first') push(photoBlock());
  model.steps.forEach((step) => {
    step.sections
      .filter((section) => section.entries.some((entry) => visibleFields(entry.fields).length))
      .forEach((section, index) => {
        const config = options.sections[section.code.toUpperCase()] ?? {};
        const tableBodySpace = section.repeatable ? bodyCapacity - tableHeadingHeight(section) : 0;
        // Reserve a writing line (font size + 10), cell padding (12), and borders (2).
        // A fixed heading that consumes the body prevents the PDF paginator from advancing.
        const table = section.repeatable && tableBodySpace >= fontSize + 24;
        const tableIsLong =
          table && estimatedTableHeight(section, options, contentWidth) > tableBodySpace;
        const largeTable = tableIsLong && config.repeatTableHeadings !== false;
        const stepHeading =
          options.flow.stepTitles &&
          index === 0 &&
          !step.sections.every((part) => part.title === step.title) ? (
            <Text
              key={`step-${step.key}`}
              minPresenceAhead={60}
              style={{ fontSize: fontSize + 2, fontWeight: 700, marginTop: 10, marginBottom: 7 }}
            >
              {runs(step.title)}
            </Text>
          ) : null;
        if (
          options.content.instructionsPlacement === 'section' &&
          options.content.instructionSection.toUpperCase() === section.code.toUpperCase()
        )
          push(instructions());
        if (largeTable) {
          if (regular.nodes.length) parts.push(regular);
          parts.push({
            key: `table-${section.key}`,
            nodes: [],
            table: section,
          });
          regular = { key: `body-${parts.length}`, nodes: [] };
        } else {
          const startNewPage = Boolean(
            config.startNewPage && (regular.nodes.length || parts.length)
          );
          if (table) {
            const [first, ...rest] = renderTableRows(section);
            const keepHeading = config.keepHeading !== false;
            const tracker = { started: false };
            push(
              <ContinuedPrintSection
                key={section.key}
                title={section.title}
                language={model.language}
                fontFamily={familyFor(section.title)}
                fontSize={fontSize}
                startNewPage={startNewPage}
                tracker={tracker}
              >
                <View wrap={keepHeading && first.canWrap}>
                  <PrintSectionStart tracker={tracker} />
                  {renderTableHeading(section, true, Boolean(stepHeading))}
                  {keepHeading ? first.row : null}
                </View>
                {!keepHeading && first.row}
                {rest.map(({ row }) => row)}
              </ContinuedPrintSection>
            );
          } else {
            regular.nodes.push(...renderRegularSection(section, stepHeading, startNewPage));
          }
        }
      });
  });
  if (movedPhotos && options.photo.placement === 'last') push(photoBlock());
  if (options.content.instructionsPlacement === 'before-declaration') push(instructions());
  if (options.content.checklistPlacement === 'last') push(checklist());
  if (options.content.checklistPlacement === 'separate-page')
    newPageBlock('checklist-page', checklist());
  push(declaration());
  if (options.content.signaturePlacement === 'separate-page')
    newPageBlock('signature-page', signatures());
  else push(signatures());
  if (options.content.officePlacement === 'separate-page') newPageBlock('office-page', officeUse());
  else push(officeUse());
  if (regular.nodes.length || !parts.length) parts.push(regular);

  return (
    <Document title={title} language={`${model.language}-IN`}>
      {parts.map((part, partIndex) => {
        const tableHeight = part.table ? tableHeadingHeight(part.table) : 0;
        const firstFlowHeader = partIndex === 0;
        const flowingPhotoHeader = firstFlowHeader && Boolean(headerPhoto);
        return (
          <Page
            key={part.key}
            size={model.settings.paperSize}
            orientation={options.paper.orientation}
            wrap
            style={{
              paddingTop: margins.top + compactHeaderInset + tableHeight + 7,
              paddingBottom: margins.bottom + footerHeight + 7,
              paddingLeft: margins.left,
              paddingRight: margins.right,
              fontFamily: familyFor(model.language === 'hi' ? model.labels.page : ''),
              fontSize,
              color: textColor,
            }}
          >
            <AdmissionPrintPageBorder
              border={options.border}
              color={borderColor}
              margin={Math.min(margins.top, margins.right, margins.bottom, margins.left)}
            />
            {standardHeader ? (
              <AdmissionStandardPrintHeader
                model={model}
                header={standardHeader}
                baseFamily={baseFamily}
                textRuns={standardTextRuns}
              />
            ) : (
              renderPageHeader()
            )}
            {firstFlowHeader && !standardHeader ? (
              <View
                wrap={false}
                style={{
                  marginTop: -compactHeaderInset - tableHeight - 7,
                  ...(flowingPhotoHeader
                    ? { paddingBottom: 7 }
                    : { height: fullHeaderInset + tableHeight + 7 }),
                }}
              >
                <View
                  style={{
                    width: headerWidth,
                    marginTop: headerMargins.top - margins.top,
                    marginLeft: headerMargins.left - margins.left,
                    minHeight: flowingPhotoHeader ? fullHeaderHeight : undefined,
                  }}
                >
                  {fullHeader(1)}
                </View>
                {flowingPhotoHeader && part.table && (
                  <View style={{ marginTop: 3 }}>{renderTableHeading(part.table)}</View>
                )}
              </View>
            ) : null}
            {part.table ? (
              <>
                <View
                  fixed
                  style={{
                    position: 'absolute',
                    top: margins.top + compactHeaderInset + 3,
                    left: margins.left,
                    right: margins.right,
                  }}
                  render={({ pageNumber, subPageNumber }) =>
                    flowingPhotoHeader && pageNumber === 1 ? null : (
                      <View
                        style={{
                          marginTop:
                            firstFlowHeader && pageNumber === 1
                              ? fullHeaderInset - compactHeaderInset
                              : 0,
                        }}
                      >
                        {renderTableHeading(
                          part.table!,
                          subPageNumber === 1,
                          true,
                          subPageNumber > 1
                        )}
                      </View>
                    )
                  }
                />
                {renderTableRows(part.table, true).map(({ row }) => row)}
              </>
            ) : (
              part.nodes
            )}
            {renderFooter()}
          </Page>
        );
      })}
    </Document>
  );
}
