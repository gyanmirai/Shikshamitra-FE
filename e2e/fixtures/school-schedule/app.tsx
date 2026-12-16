import type {} from '@mui/lab/themeAugmentation';
import type {} from '@mui/x-data-grid/themeAugmentation';
import type {} from '@mui/x-tree-view/themeAugmentation';
import type {} from '@mui/x-date-pickers/themeAugmentation';
import type {} from '@mui/material/themeCssVarsAugmentation';

import { Provider } from 'react-redux';
import { createRoot } from 'react-dom/client';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';

import { api } from 'src/redux/service';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import SchoolScheduleWorkspace from 'src/screens/communication/meetings/SchoolScheduleWorkspace';

const year = { id: '00000000-0000-0000-0000-000000000026', name: '2026–27' };
const store = configureStore({
  reducer: {
    globalState: (state = { currentYear: year }) => state,
    [api.reducerPath]: api.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({ serializableCheck: false }).concat(api.middleware),
});
const theme = createTheme(defaultSettings);

createRoot(document.getElementById('root')!).render(
  <Provider store={store}>
    <ThemeProvider theme={theme}>
      <SchoolScheduleWorkspace />
    </ThemeProvider>
  </Provider>
);
