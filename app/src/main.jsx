import React from 'react';
import ReactDOM from 'react-dom/client';
import * as Sentry from '@sentry/react';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { installGlobalErrorHandlers } from './core/errorCenter';
import { sanitizeDiagnosticData } from './core/errorSanitizer';
import './index.css';

installGlobalErrorHandlers();

if (import.meta.env.VITE_SENTRY_DSN) {
  const replayOptIn =
    typeof localStorage !== 'undefined' &&
    localStorage.getItem('nexomente_telemetry_replay_optin') === 'true';

  const integrations = [Sentry.browserTracingIntegration()];
  if (replayOptIn) {
    integrations.push(
      Sentry.replayIntegration({
        maskAllText: true,
        maskAllInputs: true,
        blockAllMedia: true,
      })
    );
  }

  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    sendDefaultPii: false,
    integrations,
    tracesSampleRate: 0.1,
    replaysSessionSampleRate: replayOptIn ? 0.05 : 0,
    replaysOnErrorSampleRate: replayOptIn ? 0.5 : 0,
    beforeSend(event) {
      return sanitizeDiagnosticData(event);
    },
    beforeBreadcrumb(breadcrumb) {
      return sanitizeDiagnosticData(breadcrumb);
    },
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary context="Global">
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);