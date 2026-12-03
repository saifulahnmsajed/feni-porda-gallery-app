import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './index.css';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const base = ((import.meta as any).env?.BASE_URL as string) || '/';
    const swUrl = `${base}sw.js`;
    navigator.serviceWorker.register(swUrl, { scope: base }).catch(() => {
      // ignore registration error in unsupported contexts
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
