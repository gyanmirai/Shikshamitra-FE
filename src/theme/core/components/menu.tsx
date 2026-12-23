import type { Theme, Components } from '@mui/material/styles';

import { handleSelectKeyDown } from 'src/utils/dropdown-select-keyboard';
import { SearchableMenuList } from 'src/components/custom-select/searchable-menu-list';

import { menuItem, dropdownScrollbar } from '../../styles';

// ----------------------------------------------------------------------

const MuiMenuItem: Components<Theme>['MuiMenuItem'] = {
  /** **************************************
   * STYLE
   *************************************** */
  styleOverrides: { root: ({ theme }) => ({ ...menuItem(theme) }) },
};

// ----------------------------------------------------------------------

const MuiMenu: Components<Theme>['MuiMenu'] = {
  defaultProps: {
    onKeyDownCapture: handleSelectKeyDown,
    slots: { list: SearchableMenuList },
  },
  styleOverrides: { paper: ({ theme }) => ({ ...dropdownScrollbar(theme) }) },
};

export const menu = { MuiMenu, MuiMenuItem };
