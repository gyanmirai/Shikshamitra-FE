import { createSlice } from '@reduxjs/toolkit';

import { clearUser } from '../auth/authSlice';

const initialSelection = { currentYear: {}, currentBoard: {}, currentMedium: {} };
const initialState: typeof initialSelection & { academicYearReady?: boolean } = initialSelection;

const globalStateSlice = createSlice({
  name: 'globalState',
  initialState,
  reducers: {
    setCurrentYear: (state, action) => {
      state.currentYear = action.payload;
    },
    setCurrentBoard: (state, action) => {
      state.currentBoard = action.payload;
    },
    setCurrentMedium: (state, action) => {
      state.currentMedium = action.payload;
    },
    academicYearResolved: (state) => {
      state.academicYearReady = true;
    },
  },
  extraReducers: (builder) =>
    builder.addCase(clearUser, (state) => {
      state.academicYearReady = false;
    }),
});

export const { setCurrentBoard, setCurrentYear, setCurrentMedium, academicYearResolved } =
  globalStateSlice.actions;
export default globalStateSlice.reducer;
