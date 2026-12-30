import 'src/global.css';

import type { UnknownAction } from '@reduxjs/toolkit';

import { api } from 'src/redux/service';
import { createRoot } from 'react-dom/client';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { configureStore } from '@reduxjs/toolkit';
import { createTheme } from 'src/theme/create-theme';
import { setupListeners } from '@reduxjs/toolkit/query';
import CustomSelect from 'src/components/custom-select';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { ThemeProvider, useColorScheme } from '@mui/material/styles';
import { defaultSettings } from 'src/components/settings/config-settings';
import { Box, Stack, Button, Typography, CssBaseline } from '@mui/material';
import AcademicImageDashboard from 'src/screens/academic/academic-image-dashboard';
import { SettingsProvider } from 'src/components/settings/context/settings-provider';

// The preview shares the Node ESM fixtures used by Playwright.
// eslint-disable-next-line import/extensions
import { year, board, medium } from '../academic-module-setup/data.mjs';
// eslint-disable-next-line import/extensions
import { insightsPermissions } from '../academic-module-setup/insights-permissions.mjs';

const otherMedium = { ...medium, id: '33333333-3333-4333-8333-444444444444', name: 'Gujarati' };
const initialContext = { currentYear: year, currentBoard: board, currentMedium: medium };

function previewContext(state: typeof initialContext | undefined, action: UnknownAction) {
  const currentState = state ?? initialContext;
  return action.type === 'preview/medium'
    ? { ...currentState, currentMedium: action.payload === otherMedium.id ? otherMedium : medium }
    : currentState;
}

const store = configureStore({
  reducer: {
    auth: () => ({
      user: { sub: 'synthetic-user' },
      sessionContext: { tenantId: 'synthetic-school' },
      permissionsInitialized: true,
      initializationVersion: 1,
      permissions: insightsPermissions({}).map((name: string) => ({
        name, isGranted: true, grantedByBuiltInAdmin: true,
      })),
    }),
    globalState: previewContext,
    confirmPopup: () => ({ isChanges: false }),
    [api.reducerPath]: api.reducer,
  },
  middleware: (getDefault) => getDefault().concat(api.middleware),
});
setupListeners(store.dispatch);

const menu = [
  ['Dashboard', GlobalIcons.dashboard],
  ['Class Teacher Assignment', GlobalIcons.family],
  ['Student Academic 360', GlobalIcons.admissionStudent],
  ['Academic Calendar', GlobalIcons.calendar],
  ['Curriculum', GlobalIcons.notebook],
  ['Timetable', GlobalIcons.clock],
  ['Homework & Assignment', GlobalIcons.documentIcon],
  ['Examination', GlobalIcons.rubricFile],
  ['Audits', GlobalIcons.history],
  ['Notification', GlobalIcons.bell],
] as const;

function Preview() {
  const dispatch = useDispatch();
  const selectedMedium = useSelector((state: ReturnType<typeof store.getState>) =>
    state.globalState.currentMedium);
  const { mode, setMode } = useColorScheme();
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <Stack
        component="header"
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        gap={2}
        useFlexGap
        flexWrap="wrap"
        sx={{ px: 2, py: 1, borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper' }}
      >
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Box sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', borderRadius: 1, p: 1 }}>
            <Iconify icon={GlobalIcons.admissionStudent} width={25} />
          </Box>
          <Typography variant="subtitle1">Demo School</Typography>
        </Stack>
        <Stack direction="row" gap={1} alignItems="center" useFlexGap flexWrap="wrap">
          <Box sx={{ width: { xs: '100%', sm: 296 } }}>
            <CustomSelect
              label="Academic Year, Board and Medium"
              value={selectedMedium.id}
              options={[medium, otherMedium].map((item) => ({
                value: item.id, label: `${year.name} / ${board.name} / ${item.name}`,
              }))}
              multiple={false}
              size="small"
              onChange={(value) => dispatch({ type: 'preview/medium', payload: String(value) })}
            />
          </Box>
          <Button size="small" variant="outlined" onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}>
            {mode === 'dark' ? 'Light theme' : 'Dark theme'}
          </Button>
          <Typography variant="caption" color="text.secondary">Synthetic data</Typography>
        </Stack>
      </Stack>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '220px minmax(0, 1fr)' } }}>
        <Stack
          component="aside"
          spacing={0.5}
          sx={{ display: { xs: 'none', md: 'flex' }, p: 1.5, borderRight: 1, borderColor: 'divider', bgcolor: 'background.paper' }}
        >
          <Typography variant="caption" color="text.secondary" sx={{ p: 1 }}>ACADEMICS</Typography>
          {menu.map(([label, icon], index) => (
            <Stack
              key={label}
              direction="row"
              alignItems="center"
              spacing={1}
              sx={{ p: 1.25, borderRadius: 1, ...(index === 0 && { bgcolor: 'action.selected', color: 'primary.main' }) }}
            >
              <Iconify icon={icon} width={18} />
              <Typography variant="body2" fontWeight={index === 0 ? 600 : 400}>{label}</Typography>
            </Stack>
          ))}
        </Stack>
        <Box component="main" sx={{ p: { xs: 1, md: 2 }, minWidth: 0 }}>
          <AcademicImageDashboard />
        </Box>
      </Box>
    </Box>
  );
}

createRoot(document.getElementById('root')!).render(
  <Provider store={store}>
    <SettingsProvider settings={defaultSettings}>
      <ThemeProvider
        defaultMode="light"
        modeStorageKey="academic-balanced-preview-mode"
        theme={createTheme(defaultSettings)}
      >
        <CssBaseline />
        <Preview />
      </ThemeProvider>
    </SettingsProvider>
  </Provider>
);
