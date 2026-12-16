import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { PlatformSettingsProvider } from './context/PlatformSettingsContext.tsx';
import { CmsContentProvider } from './context/CmsContentContext.tsx';
import { FirebaseProvider } from './context/FirebaseContext.tsx';
import { FirebaseErrorBoundary } from './components/common/FirebaseErrorBoundary.tsx';
import { installApiAuthInterceptor } from './services/authClient.ts';
import './index.css';

installApiAuthInterceptor();

(window as any).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};
const origError = console.error;
console.error = (...args: unknown[]) => {
  origError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <FirebaseErrorBoundary>
      <FirebaseProvider>
        <ThemeProvider>
          <PlatformSettingsProvider>
            <CmsContentProvider>
              <App />
            </CmsContentProvider>
          </PlatformSettingsProvider>
        </ThemeProvider>
      </FirebaseProvider>
    </FirebaseErrorBoundary>
  </React.StrictMode>
);
