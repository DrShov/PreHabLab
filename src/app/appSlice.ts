import { createSlice } from '@reduxjs/toolkit';

interface AppState {
  isReady: boolean;
}

const initialState: AppState = {
  isReady: false,
};

const appSlice = createSlice({
  initialState,
  name: 'app',
  reducers: {
    markReady(state) {
      state.isReady = true;
    },
  },
});

export const { markReady } = appSlice.actions;
export const appReducer = appSlice.reducer;
