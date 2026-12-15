import type { IColumn } from 'src/components/customizabaleTable/types';

export function settingsActionColumn(
  actionCount: number
): Pick<IColumn, 'width' | 'isFilter' | 'isSort' | 'excludeFromExport' | 'headerSx' | 'cellSx'> {
  // Reserve space for up to three icons and one overflow trigger.
  const controls = Math.min(actionCount, 4);
  const desktopTarget = 30;
  const mobileTarget = 44;
  const spacing = 16 + Math.max(0, controls - 1) * 8;
  const width = Math.max(72, controls * desktopTarget + spacing);
  const cell = { px: 1, minWidth: { xs: controls * mobileTarget + spacing, sm: width } };

  return {
    width,
    isFilter: false,
    isSort: false,
    excludeFromExport: true,
    headerSx: cell,
    cellSx: {
      ...cell,
      '& .MuiIconButton-root': {
        width: { xs: mobileTarget, sm: desktopTarget },
        height: { xs: mobileTarget, sm: desktopTarget },
      },
    },
  };
}
