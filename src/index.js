import React from 'react';
import { createRoot } from 'react-dom/client';
import './App.css';
import './styles/motion.css';
import App from './App';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { ToastProvider } from './components/ui/ToastProvider';
import { projectStore } from './core/projectStore';

const root = createRoot(document.getElementById('root'));
const render = () => root.render(
  <ErrorBoundary>
    <ToastProvider>
      <App />
    </ToastProvider>
  </ErrorBoundary>
);

projectStore.init()
  .then((result) => {
    if (result && result.migrated) console.info('[store] migrated legacy localStorage data', result.counts);
  })
  .catch((e) => console.error('[store] init failed', e))
  .finally(render);
