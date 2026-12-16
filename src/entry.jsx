import React from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import App from './main.jsx';
import AuthGate from './AuthGate.jsx';

createRoot(document.getElementById('root')).render(
  <AuthGate>
    {({ user, onLogout, onUserUpdate }) => (
      <App user={user} onLogout={onLogout} onUserUpdate={onUserUpdate} />
    )}
  </AuthGate>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD && !Capacitor.isNativePlatform()) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
