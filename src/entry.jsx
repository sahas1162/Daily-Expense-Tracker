import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './main.jsx';
import AuthGate from './AuthGate.jsx';
import ThreeDScene from './ThreeDScene.jsx';
import { useThreeDInteractive } from './useThreeDInteractive.js';
import './3d.css';

function ThreeDApp() {
  useThreeDInteractive();
  return (
    <>
      <ThreeDScene />
      <AuthGate>
        {({ user, onLogout, onUserUpdate }) => (
          <App user={user} onLogout={onLogout} onUserUpdate={onUserUpdate} />
        )}
      </AuthGate>
    </>
  );
}

createRoot(document.getElementById('root')).render(<ThreeDApp />);
