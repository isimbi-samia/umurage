import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { BASE } from '@/lib/api';

// Kept for the Install button in the menu.
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); (window as any).__installPrompt = e; window.dispatchEvent(new Event('umurage-can-install')); });
if (import.meta.env.PROD && 'serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register(`${BASE}sw.js`, { scope: BASE }).catch(() => { /* the app works without it */ }); });

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
