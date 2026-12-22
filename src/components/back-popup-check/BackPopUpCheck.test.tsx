import { Provider } from 'react-redux';
import { render } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { it, expect } from 'vitest';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';

import { BackPopUpChecked } from './BackPopUpCheck';

it('clears the legacy dirty guard when a changed form unmounts', () => {
  const store = configureStore({ reducer: { confirmPopup } });
  const { unmount } = render(
    <Provider store={store}>
      <BackPopUpChecked initialValues={{ name: 'Original' }} currentValues={{ name: 'Changed' }}>
        <div>Form</div>
      </BackPopUpChecked>
    </Provider>
  );
  expect(store.getState().confirmPopup.isChanges).toBe(true);
  unmount();
  expect(store.getState().confirmPopup.isChanges).toBe(false);
});

it('clears all legacy navigation state when the authenticated account is cleared', () => {
  const store = configureStore({ reducer: { confirmPopup } });
  store.dispatch({ type: 'confirmPopup/setIsChanges', payload: true });
  store.dispatch({ type: 'confirmPopup/setDialog', payload: true });
  store.dispatch({ type: 'confirmPopup/setNextRoute', payload: '/dashboard' });
  store.dispatch({ type: 'auth/clearUser' });
  expect(store.getState().confirmPopup).toEqual({ isChanges: false, currentRoute: '', nextRoute: '', dialog: false });
});
