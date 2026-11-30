import type { ReactNode } from 'react';

import { Text, View, Image } from '@react-pdf/renderer';

import { getLegacyAdmissionPrintColors } from './form-print-appearance';

import type { AdmissionPrintDocument } from './form-print-model';
import type { getStandardPrintHeader } from './form-print-advanced-layout';

type Props = {
  model: AdmissionPrintDocument;
  header: ReturnType<typeof getStandardPrintHeader>;
  baseFamily: string;
  textRuns: (value: string) => ReactNode;
};

/** The standard masthead is independent of the body renderer and its pagination. */
export function AdmissionStandardPrintHeader({ model, header, baseFamily, textRuns }: Props) {
  const {
    simple,
    showRegistrationDetails,
    margin,
    width,
    contentHeight,
    mastheadHeight,
    logoSize,
    titleSize,
    logoUrl,
    bannerUrl,
    schoolName,
    address,
  } = header;
  const colors = getLegacyAdmissionPrintColors(model.settings.advanced?.style);
  const registrationDetails = showRegistrationDetails && (
    <View
      style={{
        flexDirection: 'row',
        marginTop: 9,
        paddingBottom: 7,
        borderBottomWidth: 1,
        borderBottomColor: colors.strongBorder,
      }}
    >
      <View style={{ width: '65%', flexDirection: 'row', paddingRight: 25 }}>
        <Text style={{ fontSize: 8, marginRight: 6 }}>
          {textRuns(model.labels.registrationNumber)}
        </Text>
        <View style={{ flex: 1, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
          <Text style={{ fontSize: 9 }}>{textRuns(model.registrationNumber || ' ')}</Text>
        </View>
      </View>
      <View style={{ width: '35%', flexDirection: 'row' }}>
        <Text style={{ fontSize: 8, marginRight: 6 }}>{textRuns(model.labels.date)}</Text>
        <View style={{ flex: 1, borderBottomWidth: 0.5, borderBottomColor: colors.border }} />
      </View>
    </View>
  );
  return (
    <>
      <View
        fixed
        style={{
          position: 'absolute',
          top: margin,
          left: margin,
          width,
          height: contentHeight - (simple ? 10 : 9),
          fontFamily: baseFamily,
          color: colors.text,
          ...(simple && {
            borderBottomWidth: 0.7,
            borderBottomColor: colors.border,
            paddingBottom: 8,
          }),
        }}
      >
        {bannerUrl && (
          <Image
            src={bannerUrl}
            style={{
              height: simple ? 52 : 45,
              width: '100%',
              objectFit: 'contain',
              marginBottom: simple ? 5 : 6,
            }}
          />
        )}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            ...(!simple && { minHeight: mastheadHeight }),
          }}
        >
          {logoUrl && (
            <Image
              src={logoUrl}
              style={{ width: logoSize, height: logoSize, objectFit: 'contain', marginRight: 10 }}
            />
          )}
          <View style={{ flex: 1 }}>
            {schoolName && (
              <Text
                style={{
                  fontSize: simple ? 14 : 17,
                  fontWeight: 700,
                  marginBottom: simple ? 0 : 3,
                }}
              >
                {textRuns(schoolName)}
              </Text>
            )}
            {address.map((line, index) => (
              <Text key={index} style={{ fontSize: 8, marginBottom: simple ? 0 : 2 }}>
                {textRuns(line)}
              </Text>
            ))}
            <Text style={{ fontSize: titleSize, fontWeight: 700, marginTop: simple ? 2 : 5 }}>
              {textRuns(model.title)}
            </Text>
          </View>
        </View>
        {!simple && registrationDetails}
      </View>
      {simple && showRegistrationDetails && (
        <View
          fixed
          style={{
            position: 'absolute',
            top: margin + contentHeight - 10,
            left: margin,
            width,
            fontFamily: baseFamily,
            color: colors.text,
          }}
        >
          {registrationDetails}
        </View>
      )}
    </>
  );
}
