import React from 'react';
import ReactDOM from 'react-dom/client';

import App from './App.jsx';
import { initBookingDraftSync, pullBookingDrafts } from './lib/bookingDraftSync.js';
import { useAuthStore } from './stores/authStore.js';
import { useShopStore } from './stores/shopStore.js';
import './styles/index.css';

initBookingDraftSync({
  getShopId: () => useShopStore.getState().selectedShopId || null,
  getUserId: () => useAuthStore.getState().user?.id || null,
  isSignedIn: () => Boolean(useAuthStore.getState().accessToken),
});
useShopStore.subscribe((state, prev) => {
  if (state.selectedShopId !== prev?.selectedShopId) void pullBookingDrafts({ force: true });
});

// Prevent mouse wheel from changing focused number inputs.
window.addEventListener(
  'wheel',
  (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (target.type !== 'number') return;
    if (document.activeElement !== target) return;
    event.preventDefault();
  },
  { passive: false }
);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
