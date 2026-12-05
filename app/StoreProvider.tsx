'use client';

import type { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { store } from '../lib/store';

const initial = store.getState();
const serverState = {
  ...initial,
  auth: { ...initial.auth, user: null, accessToken: null, refreshToken: null, isAuthenticated: false },
};

export default function StoreProvider({ children }: { children: ReactNode }) {
  return <Provider store={store} serverState={serverState}>{children}</Provider>;
}
