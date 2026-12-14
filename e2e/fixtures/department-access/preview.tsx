import 'src/components/scrollbar/styles.css';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { createRoot } from 'react-dom/client';
import { configureStore } from '@reduxjs/toolkit';
import { createTheme } from 'src/theme/create-theme';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { defaultSettings } from 'src/components/settings';
import Department from 'src/screens/security/department/page';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';

const store = configureStore({
  reducer: { confirmPopup, [api.reducerPath]: api.reducer },
  middleware: (getDefault) => getDefault().concat(api.middleware),
});

createRoot(document.getElementById('root')!).render(
  <Provider store={store}>
    <ThemeProvider theme={createTheme(defaultSettings)} defaultMode="light">
      <CssBaseline />
      <main>
        <Department />
      </main>
    </ThemeProvider>
  </Provider>
);
